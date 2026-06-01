//B2BPurchaseForm.jsx
// src/Components/Purchases/B2BPurchaseForm.jsx
import React, { useState, useEffect, useRef } from 'react';
import { 
    X, Calendar, User, Phone, FileDigit, Receipt,
    Plus, Trash2, Save, Calculator, DollarSign, Truck,
    Upload, Eye, Tag, Info, ArrowLeft
} from 'lucide-react';
import { getNextBillNumber } from '../../services/B2BPurchaseService';
import { getB2BSuppliers } from '../../services/SupplierService';
import { getAccounts, getBankAccounts } from '../../services/FinancialService';

const B2BPurchaseForm = ({ selectedPurchase, onSave, onClose }) => {
    const isEditing = !!selectedPurchase;
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // File upload state
    const [invoiceFile, setInvoiceFile] = useState(null);
    const [removeExistingImage, setRemoveExistingImage] = useState(false);
    const [previewImage, setPreviewImage] = useState(null);
    
    // Supplier autocomplete state
    const [suppliers, setSuppliers] = useState([]);
    const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
    const [supplierSearchQuery, setSupplierSearchQuery] = useState('');
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const dropdownRef = useRef(null);
    const supplierInputRef = useRef(null);

    // Accounts state
    const [accounts, setAccounts] = useState([]);
    const [bankAccounts, setBankAccounts] = useState([]);
    const [accountsLoaded, setAccountsLoaded] = useState(false);

    // Initialize form data - IMMEDIATELY populate with selectedPurchase data if editing
    const getInitialFormData = () => {
        if (selectedPurchase) {
            // IMMEDIATELY populate data from selectedPurchase without waiting for accounts
            const purchaseItems = (selectedPurchase.items || selectedPurchase.Items || []).map(item => ({
                description: item.description || item.Description || '',
                quantity: item.quantity ?? item.Quantity ?? 1,
                unitPrice: item.unitPrice ?? item.UnitPrice ?? 0,
                discountAmount: item.discountAmount ?? item.DiscountAmount ?? 0,
                discountAccountId: item.discountAccountId || item.DiscountAccountId || '',
                discountAccountDisplay: item.discountAccountId || item.DiscountAccountId || '',
                taxPercent: item.taxPercent ?? item.TaxRate ?? 0,
                accountId: item.accountId || item.AccountId || '',
                accountDisplay: item.accountId || item.AccountId || '',
                taxAccountId: item.taxAccountId || item.TaxAccountId || '',
                taxAccountDisplay: item.taxAccountId || item.TaxAccountId || ''
            }));

            return {
                billNo: selectedPurchase.billNo || selectedPurchase.BillNo || '',
                billDate: (selectedPurchase.billDate || selectedPurchase.BillDate || new Date()).toString().split('T')[0],
                dueDate: (selectedPurchase.dueDate || selectedPurchase.DueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)).toString().split('T')[0],
                supplierName: selectedPurchase.supplier || selectedPurchase.Supplier || '',
                phoneNumber: selectedPurchase.contact || selectedPurchase.Contact || '',
                address: selectedPurchase.address || selectedPurchase.Address || '',
                reference: selectedPurchase.reference || selectedPurchase.Reference || '',
                advancePayment: selectedPurchase.advancePayment ?? selectedPurchase.PaidAmount ?? 0,
                paymentAccountId: selectedPurchase.paymentAccountId || selectedPurchase.PaymentAccountId || '',
                paymentAccountDisplay: selectedPurchase.paymentAccountId || selectedPurchase.PaymentAccountId || '',
                invoicePicture: selectedPurchase.invoicePicture || selectedPurchase.InvoicePicture || null,
                items: purchaseItems
            };
        }
        
        return {
            billNo: '',
            billDate: new Date().toISOString().split('T')[0],
            dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            supplierName: '',
            phoneNumber: '',
            address: '',
            reference: '',
            advancePayment: 0,
            paymentAccountId: '',
            paymentAccountDisplay: '',
            invoicePicture: null,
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

    // Only show loading for bill number in create mode
    const [loadingBillNumber, setLoadingBillNumber] = useState(!selectedPurchase);

    // Fetch all suppliers and accounts on component mount
    useEffect(() => {
        fetchSuppliers();
        fetchAccounts();
    }, []);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target) &&
                supplierInputRef.current && !supplierInputRef.current.contains(event.target)) {
                setShowSupplierDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

   const fetchSuppliers = async () => {
        try {
            const response = await getB2BSuppliers();
            // FIX: Axios wraps the actual response inside a 'data' object
            const resPayload = response.data; 

            if (resPayload && resPayload.success) {
                const data = resPayload.data; // Yeh backend ka 'stats' object hai
                let suppliersList = [];
                
                // Safely extract the Suppliers array
                if (Array.isArray(data)) suppliersList = data;
                else if (data.suppliers && Array.isArray(data.suppliers)) suppliersList = data.suppliers;
                else if (data.Suppliers && Array.isArray(data.Suppliers)) suppliersList = data.Suppliers;
                else if (data.data && Array.isArray(data.data)) suppliersList = data.data;
                
                setSuppliers(suppliersList);
            } else {
                setSuppliers([]);
            }
        } catch (error) {
            console.error('Error fetching suppliers:', error);
            setSuppliers([]);
        }
    };

    // Fetch accounts
    const fetchAccounts = async () => {
        try {
            const [accRes, bankRes] = await Promise.all([
                getAccounts().catch(() => ({ data: { success: false, data: [] } })),
                getBankAccounts().catch(() => ({ data: { success: false, data: [] } }))
            ]);
            
            if (accRes?.data?.success) {
                const accList = accRes.data.data || [];
                setAccounts(accList);
            }
            if (bankRes?.data?.success) {
                setBankAccounts(bankRes.data.data || []);
            }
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

    // Update account display names when accounts load - SMOOTH UPDATE
    useEffect(() => {
        if (selectedPurchase && accountsLoaded && accounts.length > 0) {
            setFormData(prevFormData => {
                // Find payment account
                const paymentAccId = prevFormData.paymentAccountId;
                const paymentAcc = accounts.find(a => 
                    (a.Code || a.code) == paymentAccId
                );

                // Update items with proper account display names
                const updatedItems = prevFormData.items.map(item => {
                    const expenseAcc = accounts.find(a => (a.Code || a.code) == item.accountId);
                    const taxAcc = accounts.find(a => (a.Code || a.code) == item.taxAccountId);
                    const discAcc = accounts.find(a => (a.Code || a.code) == item.discountAccountId);

                    return {
                        ...item,
                        discountAccountDisplay: formatAccountDisplay(discAcc) || '',
                        accountDisplay: formatAccountDisplay(expenseAcc) || '',
                        taxAccountDisplay: formatAccountDisplay(taxAcc) || ''
                    };
                });

                return {
                    ...prevFormData,
                    paymentAccountDisplay: formatAccountDisplay(paymentAcc) || '',
                    items: updatedItems
                };
            });
        }
    }, [selectedPurchase, accountsLoaded, accounts]);

    // Filter available payment accounts
    const availablePaymentAccounts = React.useMemo(() => {
        const usedBankCodes = bankAccounts.map(b => (b.NominalCode || b.nominalCode)?.toString());
        return accounts.filter(acc => !usedBankCodes.includes((acc.Code || acc.code)?.toString()));
    }, [accounts, bankAccounts]);

    // Helper functions for supplier data
    const getSupplierDisplayName = (supplier) => {
        return supplier.supplierName || supplier.SupplierName || supplier.name || supplier.Name || supplier.supplier || supplier.Supplier || 'Unknown';
    };
    const getSupplierContact = (supplier) => {
        return supplier.contact || supplier.Contact || supplier.phone || supplier.Phone || supplier.phoneNumber || supplier.PhoneNumber || '';
    };
    const getSupplierAddress = (supplier) => {
        return supplier.address || supplier.Address || '';
    };
    const getSupplierId = (supplier) => {
        return supplier.id || supplier.Id || supplier.supplierId || supplier.SupplierId || Math.random();
    };
    const getSupplierTotalBills = (supplier) => {
        return supplier.totalBills || supplier.TotalBills || supplier.purchaseCount || supplier.PurchaseCount || 0;
    };

    // Filter suppliers
    const filteredSuppliers = suppliers.filter(supplier => {
        const name = getSupplierDisplayName(supplier).toLowerCase();
        const contact = getSupplierContact(supplier);
        const query = (supplierSearchQuery || formData.supplierName).toLowerCase();
        return name.includes(query) || contact.includes(formData.supplierName);
    }).slice(0, 8);

    const handleSupplierSelect = (supplier) => {
        setSelectedSupplier(supplier);
        setFormData({
            ...formData,
            supplierName: getSupplierDisplayName(supplier),
            phoneNumber: getSupplierContact(supplier),
            address: getSupplierAddress(supplier)
        });
        setSupplierSearchQuery('');
        setShowSupplierDropdown(false);
    };

    const handleSupplierNameChange = (e) => {
        const value = e.target.value;
        setFormData({ ...formData, supplierName: value });
        setSupplierSearchQuery(value);
        setShowSupplierDropdown(true);
        setSelectedSupplier(null);
        if (!value && selectedSupplier) {
            setFormData(prev => ({ ...prev, phoneNumber: '', address: '' }));
            setSelectedSupplier(null);
        }
    };

    const handleSupplierNameBlur = () => {
        setTimeout(() => setShowSupplierDropdown(false), 200);
    };

    const handlePhoneChange = (e) => {
        const val = e.target.value.replace(/\D/g, '').slice(0, 11);
        setFormData({ ...formData, phoneNumber: val });
        const matchingSupplier = suppliers.find(s => getSupplierContact(s) === val);
        if (matchingSupplier && getSupplierDisplayName(matchingSupplier) !== formData.supplierName) {
            setFormData(prev => ({ 
                ...prev, 
                supplierName: getSupplierDisplayName(matchingSupplier),
                address: getSupplierAddress(matchingSupplier)
            }));
            setSelectedSupplier(matchingSupplier);
        }
    };

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
            if (!allowedTypes.includes(selectedFile.type)) {
                alert('Please upload only PDF, JPEG, or PNG files.');
                e.target.value = '';
                return;
            }
            if (selectedFile.size > 10 * 1024 * 1024) {
                alert('File size should not exceed 10MB.');
                e.target.value = '';
                return;
            }
            setInvoiceFile(selectedFile);
            setRemoveExistingImage(false);
        }
    };

    const handleViewDocument = (base64String) => {
        if (!base64String) return;
        try {
            const byteCharacters = atob(base64String);
            if (byteCharacters.startsWith('%PDF')) {
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
                const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
                window.open(URL.createObjectURL(blob), '_blank');
                return;
            }
            const firstByte = byteCharacters.charCodeAt(0);
            const secondByte = byteCharacters.charCodeAt(1);
            if (firstByte === 0x89 && secondByte === 0x50) {
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
                const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'image/png' });
                window.open(URL.createObjectURL(blob), '_blank');
                return;
            }
            if (firstByte === 0xFF && secondByte === 0xD8) {
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
                const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'image/jpeg' });
                window.open(URL.createObjectURL(blob), '_blank');
                return;
            }
            window.open(`data:image/jpeg;base64,${base64String}`, '_blank');
        } catch (e) {
            window.open(`data:image/jpeg;base64,${base64String}`, '_blank');
        }
    };

   
// Fetch next bill number for new purchase
    useEffect(() => {
        const fetchBillNumber = async () => {
            if (!selectedPurchase) {
                try {
                    const response = await getNextBillNumber();
                    // FIX: Added .data to access the axios payload correctly
                    setFormData(prev => ({ ...prev, billNo: response.data.billNo }));
                } catch (error) {
                    console.error('Error fetching bill number:', error);
                } finally {
                    setLoadingBillNumber(false);
                }
            }
        };
        fetchBillNumber();
    }, [selectedPurchase]);



    // Calculate totals immediately with existing data
    useEffect(() => {
        let net = 0;
        let tax = 0;
        let totalDiscount = 0;

        formData.items.forEach(item => {
            const qty = Number(item.quantity) || 0;
            const price = Number(item.unitPrice) || 0;
            const discount = Number(item.discountAmount) || 0;
            const taxRate = Number(item.taxPercent) || 0;
            totalDiscount += discount;
            const subtotal = qty * price;
            const afterDiscount = subtotal - discount;
            const taxAmount = afterDiscount * (taxRate / 100);
            net += afterDiscount;
            tax += taxAmount;
        });

        const gross = net + tax;
        const remaining = gross - (Number(formData.advancePayment) || 0);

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
            // For number fields, ensure we always have a valid number
            const numValue = value === '' ? 0 : parseFloat(value);
            newItems[index][field] = isNaN(numValue) ? 0 : numValue;
        } else if (field === 'discountAccountId' || field === 'accountId' || field === 'taxAccountId') {
            // Handle account code fields with display
            const match = value.toString().match(/(\d+)/);
            const extractedCode = match ? match[1] : '';
            newItems[index][field] = extractedCode;
            // Ensure display value is always a string, never undefined
            newItems[index][field.replace('Id', 'Display')] = value || '';
        } else {
            newItems[index][field] = value || '';
        }
        setFormData({ ...formData, items: newItems });
    };

    const handleClose = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onClose) onClose();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        
        if (!formData.supplierName || !formData.phoneNumber) {
            alert('Supplier Name and Phone Number are required!');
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

        const hasMissingAccount = formData.items.some(item => !item.accountId);
        if (hasMissingAccount) {
            alert('All line items must have an Expense Account Code!');
            return;
        }

        const hasDiscountWithoutAccount = formData.items.some(
            item => Number(item.discountAmount) > 0 && !item.discountAccountId
        );
        if (hasDiscountWithoutAccount) {
            alert('Discount Account Code is required when discount amount is greater than 0!');
            return;
        }

        const hasTaxWithoutAccount = formData.items.some(
            item => Number(item.taxPercent) > 0 && !item.taxAccountId
        );
        if (hasTaxWithoutAccount) {
            alert('Tax Account Code is required when tax percent is greater than 0!');
            return;
        }

        const advPayment = Number(formData.advancePayment) || 0;
        if (advPayment > 0 && !formData.paymentAccountId) {
            alert('Payment Account is required when Advance Payment is greater than 0!');
            return;
        }

        const hasEmptyDescription = formData.items.some(item => !item.description?.trim());
        if (hasEmptyDescription) {
            alert('All line items must have a description!');
            return;
        }

        setIsSubmitting(true);

        const submitData = new FormData();
        submitData.append('billDate', formData.billDate);
        submitData.append('dueDate', formData.dueDate);
        submitData.append('supplier', formData.supplierName);
        submitData.append('contact', formData.phoneNumber);
        submitData.append('address', formData.address || '');
        submitData.append('reference', formData.reference || '');
        submitData.append('advancePayment', advPayment);
        submitData.append('paymentAccountId', formData.paymentAccountId || 0);
        
        const itemsPayload = formData.items.map(item => ({
            description: item.description?.trim() || '',
            quantity: Number(item.quantity) || 0,
            unitPrice: Number(item.unitPrice) || 0,
            discountAmount: Number(item.discountAmount) || 0,
            discountAccountId: parseInt(item.discountAccountId) || 0,
            taxPercent: Number(item.taxPercent) || 0,
            accountId: parseInt(item.accountId) || 5000,
            taxAccountId: parseInt(item.taxAccountId) || 0
        }));
        
        submitData.append('items', JSON.stringify(itemsPayload));

        if (invoiceFile) {
            submitData.append('invoiceFile', invoiceFile);
        } else if (removeExistingImage) {
            submitData.append('removeInvoicePicture', 'true');
        }

        try {
            await onSave(submitData, formData.billNo, isEditing);
        } catch (err) {
            console.error('Save error:', err);
            alert(`Failed to save: ${err.response?.data?.message || err.message || 'Error'}`);
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const inputClasses = "w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all duration-300 hover:shadow-sm";
    const labelClasses = "block text-sm font-bold text-gray-700 ml-1";
    const sectionTitleClasses = "text-xl font-extrabold text-gray-900 flex items-center mb-6 border-b border-gray-200 pb-3";

    // Show loading only for new purchase bill number generation
    const isCreateMode = !isEditing && loadingBillNumber;

    return (
        <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 flex flex-col items-center bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-100 via-gray-50 to-indigo-200 relative overflow-hidden">
            
            {/* Decorative Background Elements */}
            <div className="absolute top-0 left-0 w-96 h-96 bg-blue-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>

            {/* Accounts Datalist */}
            <datalist id="b2bAccountsList">
                {accounts.map(acc => (
                    <option key={acc.Code || acc.code} value={`${acc.Code || acc.code} - ${acc.Name || acc.name} (${acc.Category || acc.category})`} />
                ))}
            </datalist>
            <datalist id="b2bPaymentAccountsList">
                {availablePaymentAccounts.map(acc => (
                    <option key={acc.Code || acc.code} value={`${acc.Code || acc.code} - ${acc.Name || acc.name}`} />
                ))}
            </datalist>

            {/* Image Preview Modal */}
            {previewImage && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setPreviewImage(null)}>
                    <div className="relative max-w-6xl w-full bg-white p-2 rounded-2xl shadow-2xl max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>
                        <div className="sticky top-0 flex justify-between items-center mb-2 bg-white p-2 rounded-t-xl z-10">
                            <span className="text-sm font-bold text-slate-600">Invoice Preview</span>
                            <button className="bg-red-500 text-white rounded-full w-10 h-10 flex items-center justify-center hover:bg-red-600" onClick={() => setPreviewImage(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <img src={previewImage} alt="Preview" className="w-full h-auto max-h-[80vh] object-contain rounded-xl" />
                    </div>
                </div>
            )}

            <div className="w-full max-w-7xl relative z-10">
                {/* Back Button */}
                <button onClick={handleClose} className="group mb-6 flex items-center gap-2 text-black hover:text-blue-700 font-semibold transition-colors duration-300">
                    <div className="bg-white/60 p-2 rounded-lg group-hover:bg-blue-100 transition-colors shadow-sm">
                        <ArrowLeft size={20} className="transform group-hover:-translate-x-1 transition-transform" />
                    </div>
                    Back to Purchases
                </button>

                {/* Main Form Container */}
                <form onSubmit={handleSubmit} className="w-full bg-white/80 backdrop-blur-xl p-8 sm:p-10 rounded-[2.5rem] shadow-2xl border border-white">
                    
                    {/* Header Badge */}
                    <div className="mb-10 text-center">
                        <span className="inline-block py-1 px-3 rounded-full bg-blue-100 text-blue-800 text-sm font-bold tracking-wider mb-3">
                            {isEditing ? 'UPDATE RECORD' : 'NEW PURCHASE'}
                        </span>
                        <h3 className="text-4xl font-extrabold text-gray-900 tracking-tight">
                            {isEditing ? 'Edit B2B Purchase' : 'Create New B2B Purchase'}
                        </h3>
                        <p className="text-gray-500 text-sm mt-2">
                            {isEditing ? 'Update purchase details' : 'Fill details to create B2B purchase bill'}
                        </p>
                    </div>

                    {/* Purchase Info Section */}
                    <div className="bg-white/60 p-6 md:p-8 rounded-[2rem] border border-blue-100 shadow-sm mb-8">
                        <h5 className={sectionTitleClasses}>
                            <Receipt size={24} className="mr-2 text-blue-600" />
                            Purchase Information
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            <div>
                                <label className={labelClasses}>Bill #</label>
                                <input 
                                    type="text" 
                                    value={isCreateMode ? 'Generating...' : formData.billNo} 
                                    disabled 
                                    className={`${inputClasses} bg-gray-100 text-gray-500 cursor-not-allowed font-mono`} 
                                />
                            </div>
                            <div>
                                <label className={labelClasses}>Bill Date <span className="text-rose-500">*</span></label>
                                <div className="relative mt-1">
                                    <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                    <input type="date" value={formData.billDate} onChange={(e) => setFormData({...formData, billDate: e.target.value})} required disabled={isSubmitting} className={`${inputClasses} pl-12 disabled:opacity-50`} />
                                </div>
                            </div>
                            <div>
                                <label className={labelClasses}>Due Date <span className="text-rose-500">*</span></label>
                                <div className="relative mt-1">
                                    <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                    <input type="date" value={formData.dueDate} onChange={(e) => setFormData({...formData, dueDate: e.target.value})} required disabled={isSubmitting} className={`${inputClasses} pl-12 disabled:opacity-50`} />
                                </div>
                            </div>
                            
                            {/* Supplier Name with Autocomplete */}
                            <div className="relative">
                                <label className={labelClasses}>Supplier Name <span className="text-rose-500">*</span></label>
                                <div className="relative mt-1">
                                    <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500 z-10" />
                                    <input ref={supplierInputRef} type="text" value={formData.supplierName} onChange={handleSupplierNameChange} onFocus={() => { setSupplierSearchQuery(formData.supplierName); setShowSupplierDropdown(true); }} onBlur={handleSupplierNameBlur} placeholder="Type to search existing suppliers..." required disabled={isSubmitting} className={`${inputClasses} pl-12 disabled:opacity-50`} autoComplete="off" />
                                    
                                    {showSupplierDropdown && filteredSuppliers.length > 0 && (
                                        <div ref={dropdownRef} className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto">
                                            {filteredSuppliers.map((supplier, index) => (
                                                <div key={getSupplierId(supplier) || index} onClick={() => handleSupplierSelect(supplier)} className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-0 transition-colors">
                                                    <div className="flex items-start justify-between">
                                                        <div className="flex-1">
                                                            <p className="font-bold text-gray-800">{getSupplierDisplayName(supplier)}</p>
                                                            {getSupplierContact(supplier) && <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5"><Phone size={12} /> {getSupplierContact(supplier)}</p>}
                                                            {getSupplierAddress(supplier) && <p className="text-xs text-gray-500 flex items-start gap-1 mt-0.5"><Truck size={12} className="mt-0.5 flex-shrink-0" /> <span className="line-clamp-1">{getSupplierAddress(supplier)}</span></p>}
                                                        </div>
                                                        {getSupplierTotalBills(supplier) > 0 && <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-bold ml-2 flex-shrink-0">{getSupplierTotalBills(supplier)} purchase{getSupplierTotalBills(supplier) !== 1 ? 's' : ''}</span>}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    
                                    {showSupplierDropdown && supplierSearchQuery && filteredSuppliers.length === 0 && (
                                        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 p-4 text-center">
                                            <p className="text-gray-500 text-sm">No existing suppliers found</p>
                                            <p className="text-xs text-gray-400 mt-1">New supplier will be created</p>
                                        </div>
                                    )}
                                </div>
                                {selectedSupplier && <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1"><User size={12} /> Existing supplier selected</p>}
                            </div>
                            
                            <div>
                                <label className={labelClasses}>Phone Number <span className="text-rose-500">*</span> (11 digits)</label>
                                <div className="relative mt-1">
                                    <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                    <input type="tel" value={formData.phoneNumber} onChange={handlePhoneChange} placeholder="03XXXXXXXXX" required maxLength={11} disabled={isSubmitting} className={`${inputClasses} pl-12 disabled:opacity-50 ${selectedSupplier ? 'bg-blue-50/50' : ''}`} />
                                </div>
                            </div>
                            
                            <div>
                                <label className={labelClasses}>Reference (Optional)</label>
                                <div className="relative mt-1">
                                    <FileDigit size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                    <input type="text" value={formData.reference || ''} onChange={(e) => setFormData({...formData, reference: e.target.value})} placeholder="PO / Reference #" disabled={isSubmitting} className={`${inputClasses} pl-12 disabled:opacity-50`} />
                                </div>
                            </div>
                            <div className="md:col-span-2 lg:col-span-3">
                                <label className={labelClasses}>Address (Optional)</label>
                                <div className="relative mt-1">
                                    <Truck size={18} className="absolute left-4 top-4 text-blue-500" />
                                    <textarea value={formData.address || ''} onChange={(e) => setFormData({...formData, address: e.target.value})} placeholder="Supplier address" rows={2} disabled={isSubmitting} className={`${inputClasses} pl-12 disabled:opacity-50 ${selectedSupplier ? 'bg-blue-50/50' : ''}`} />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Invoice Upload Section */}
                    <div className="bg-white/60 p-6 md:p-8 rounded-[2rem] border border-blue-100 shadow-sm mb-8">
                        <h5 className={sectionTitleClasses}>
                            <Upload size={24} className="mr-2 text-blue-600" />
                            Upload Invoice Document (Optional)
                        </h5>
                        <input type="file" id="b2bInvoiceInput" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} disabled={isSubmitting}
                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-xl file:border file:border-blue-200 file:text-sm file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 file:cursor-pointer file:shadow-sm file:transition-colors mb-3 disabled:opacity-50" />
                        <p className="text-xs text-gray-400 mt-1">Accepted formats: PDF, JPG, JPEG, PNG (Max 10MB)</p>
                        
                        {invoiceFile && (
                            <div className="flex flex-col gap-2 mb-3 mt-4">
                                <div className="bg-white p-3 rounded-lg border border-gray-200 text-sm text-gray-600">
                                    <span className="font-bold">{invoiceFile.name}</span> ({(invoiceFile.size / 1024).toFixed(2)} KB)
                                </div>
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => window.open(URL.createObjectURL(invoiceFile), '_blank')} className="flex-1 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800 flex justify-center items-center gap-2 transition-colors">
                                        <Eye size={16} /> Open in New Tab
                                    </button>
                                    <button type="button" onClick={() => { setInvoiceFile(null); document.getElementById('b2bInvoiceInput').value = ''; }} className="py-2.5 px-4 bg-rose-100 text-rose-600 rounded-xl text-sm font-semibold hover:bg-rose-200 flex justify-center items-center gap-2 transition-colors">
                                        <Trash2 size={16} /> Remove
                                    </button>
                                </div>
                            </div>
                        )}

                        {!invoiceFile && formData.invoicePicture && !removeExistingImage && (
                            <div className="flex flex-col gap-2 mb-3 mt-4">
                                <div className="bg-white p-3 rounded-lg border border-gray-200 text-sm text-gray-600">
                                    <span className="font-bold">Saved document available</span>
                                </div>
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => handleViewDocument(formData.invoicePicture)} className="flex-1 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800 flex justify-center items-center gap-2 transition-colors">
                                        <Eye size={16} /> View Saved Document
                                    </button>
                                    <button type="button" onClick={() => setRemoveExistingImage(true)} className="py-2.5 px-4 bg-rose-100 text-rose-600 rounded-xl text-sm font-semibold hover:bg-rose-200 flex justify-center items-center gap-2 transition-colors">
                                        <Trash2 size={16} /> Delete Saved
                                    </button>
                                </div>
                            </div>
                        )}

                        {!invoiceFile && removeExistingImage && formData.invoicePicture && (
                            <p className="text-sm text-rose-500 font-bold mb-3 mt-4 flex items-center gap-1">
                                <Trash2 size={14}/> Existing document will be permanently deleted upon saving.
                            </p>
                        )}
                    </div>

                    {/* Account Info Banner */}
                    <div className="flex items-start gap-3 bg-blue-50 text-blue-800 p-4 rounded-xl border border-blue-100 mb-8">
                        <Info size={20} className="shrink-0 text-blue-500 mt-0.5" />
                        <p className="text-sm font-bold">
                            <span className="text-rose-500">*</span> Each item requires an Expense Account Code. Discount Account and Tax Account are mandatory when discount or tax is applied.
                        </p>
                    </div>

                    {/* Line Items Section */}
                    <div className="bg-white/60 p-6 md:p-8 rounded-[2rem] border border-blue-100 shadow-sm mb-8">
                        <div className="flex justify-between items-center mb-6">
                            <h5 className="text-xl font-extrabold text-gray-900 flex items-center">
                                <Calculator size={24} className="mr-2 text-blue-600" />
                                Line Items
                            </h5>
                            <button type="button" onClick={addLineItem} disabled={isSubmitting} className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-sm font-bold hover:from-blue-700 hover:to-indigo-700 flex items-center gap-2 disabled:opacity-50 shadow-lg transition-all">
                                <Plus size={20} /> Add Item
                            </button>
                        </div>
                        
                        <div className="overflow-x-auto rounded-xl border border-gray-200">
                            <table className="w-full min-w-[1800px]">
                                <thead className="bg-blue-50">
                                    <tr>
                                        <th className="px-4 py-4 text-left text-xs font-black text-blue-700 uppercase tracking-wider w-[20%]">Description <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-4 text-center text-xs font-black text-blue-700 uppercase tracking-wider w-[7%]">Qty <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-4 text-right text-xs font-black text-blue-700 uppercase tracking-wider w-[10%]">Unit Price <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-4 text-right text-xs font-black text-blue-700 uppercase tracking-wider w-[10%]">Discount</th>
                                        <th className="px-4 py-4 text-left text-xs font-black text-blue-700 uppercase tracking-wider w-[14%]">Disc Account</th>
                                        <th className="px-4 py-4 text-right text-xs font-black text-blue-700 uppercase tracking-wider w-[8%]">Tax %</th>
                                        <th className="px-4 py-4 text-left text-xs font-black text-blue-700 uppercase tracking-wider w-[14%]">Expense Acc <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-4 text-left text-xs font-black text-blue-700 uppercase tracking-wider w-[14%]">Tax Account</th>
                                        <th className="px-4 py-4 text-right text-xs font-black text-blue-700 uppercase tracking-wider w-[8%]">Total</th>
                                        <th className="px-4 py-4 text-center text-xs font-black text-blue-700 uppercase tracking-wider w-[3%]"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {formData.items.length === 0 ? (
                                        <tr><td colSpan="10" className="px-4 py-16 text-center text-gray-400"><Receipt size={48} className="mx-auto mb-4 opacity-30" /><p className="text-lg">No items added yet</p><p className="text-sm">Click "Add Item" to start adding line items</p></td></tr>
                                    ) : (
                                        formData.items.map((item, index) => {
                                            const qty = Number(item.quantity) || 0;
                                            const price = Number(item.unitPrice) || 0;
                                            const discount = Number(item.discountAmount) || 0;
                                            const taxRate = Number(item.taxPercent) || 0;
                                            const total = (qty * price - discount) * (1 + taxRate / 100);
                                            
                                            return (
                                                <tr key={index} className="hover:bg-blue-50/30 transition-colors">
                                                    <td className="px-3 py-2">
                                                        <input 
                                                            type="text" 
                                                            value={item.description || ''} 
                                                            onChange={(e) => updateLineItem(index, 'description', e.target.value)} 
                                                            placeholder="Item description" 
                                                            required 
                                                            disabled={isSubmitting} 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-blue-400 text-sm font-medium transition-all" 
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input 
                                                            type="number" 
                                                            value={item.quantity ?? 1} 
                                                            onChange={(e) => updateLineItem(index, 'quantity', e.target.value)} 
                                                            min="0.01" 
                                                            step="0.01" 
                                                            required 
                                                            disabled={isSubmitting} 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-blue-400 text-sm font-medium text-center transition-all" 
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input 
                                                            type="number" 
                                                            value={item.unitPrice ?? 0} 
                                                            onChange={(e) => updateLineItem(index, 'unitPrice', e.target.value)} 
                                                            min="0" 
                                                            step="0.01" 
                                                            required 
                                                            disabled={isSubmitting} 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-blue-400 text-sm font-medium text-right transition-all" 
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input 
                                                            type="number" 
                                                            value={item.discountAmount ?? 0} 
                                                            onChange={(e) => updateLineItem(index, 'discountAmount', e.target.value)} 
                                                            min="0" 
                                                            step="0.01" 
                                                            disabled={isSubmitting} 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-blue-400 text-sm font-medium text-right transition-all" 
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input 
                                                            type="text" 
                                                            list="b2bAccountsList" 
                                                            value={item.discountAccountDisplay || ''} 
                                                            onChange={(e) => updateLineItem(index, 'discountAccountId', e.target.value)} 
                                                            placeholder="e.g. 4100" 
                                                            required={Number(item.discountAmount) > 0} 
                                                            disabled={isSubmitting} 
                                                            className={`w-full px-4 py-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-blue-400 text-sm font-medium transition-all ${Number(item.discountAmount) > 0 && !item.discountAccountId ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`} 
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input 
                                                            type="number" 
                                                            value={item.taxPercent ?? 0} 
                                                            onChange={(e) => updateLineItem(index, 'taxPercent', e.target.value)} 
                                                            min="0" 
                                                            max="100" 
                                                            step="0.01" 
                                                            disabled={isSubmitting} 
                                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-blue-400 text-sm font-medium text-right transition-all" 
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input 
                                                            type="text" 
                                                            list="b2bAccountsList" 
                                                            value={item.accountDisplay || ''} 
                                                            onChange={(e) => updateLineItem(index, 'accountId', e.target.value)} 
                                                            placeholder="e.g. 5000" 
                                                            required 
                                                            disabled={isSubmitting} 
                                                            className={`w-full px-4 py-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-blue-400 text-sm font-medium transition-all ${!item.accountId ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`} 
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <input 
                                                            type="text" 
                                                            list="b2bAccountsList" 
                                                            value={item.taxAccountDisplay || ''} 
                                                            onChange={(e) => updateLineItem(index, 'taxAccountId', e.target.value)} 
                                                            placeholder="e.g. 2256" 
                                                            required={Number(item.taxPercent) > 0} 
                                                            disabled={isSubmitting} 
                                                            className={`w-full px-4 py-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-blue-400 text-sm font-medium transition-all ${Number(item.taxPercent) > 0 && !item.taxAccountId ? 'border-rose-300 bg-rose-50' : 'border-gray-200'}`} 
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="px-4 py-3 text-right text-sm font-bold text-blue-700 whitespace-nowrap bg-blue-50/50 rounded-lg">
                                                            Rs. {total.toFixed(2)}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2 text-center">
                                                        <button type="button" onClick={() => removeLineItem(index)} disabled={isSubmitting} className="p-2 hover:bg-rose-50 rounded-lg disabled:opacity-50 transition-colors">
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
                        <div className="bg-white/60 p-6 md:p-8 rounded-[2rem] border border-blue-100 shadow-sm">
                            <h5 className={sectionTitleClasses}>
                                <DollarSign size={24} className="mr-2 text-blue-600" />
                                Payment
                            </h5>
                            <div className="mb-5">
                                <label className={labelClasses}>
                                    Payment Account {Number(formData.advancePayment) > 0 ? <span className="text-rose-500">*</span> : <span className="text-gray-400">(Optional)</span>}
                                </label>
                                <input 
                                    type="text" 
                                    list="b2bPaymentAccountsList" 
                                    placeholder="Bank/Cash Account..." 
                                    required={Number(formData.advancePayment) > 0}
                                    value={formData.paymentAccountDisplay || ''} 
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        const match = val.match(/(\d+)/);
                                        const code = match ? match[1] : '';
                                        setFormData({...formData, paymentAccountDisplay: val || '', paymentAccountId: code || ''});
                                    }} 
                                    className={`${inputClasses} mt-1`} 
                                    disabled={isSubmitting}
                                />
                            </div>
                            <div>
                                <label className={labelClasses}>Advance Payment (Rs.)</label>
                                <input type="number" value={formData.advancePayment ?? 0} onChange={(e) => setFormData({...formData, advancePayment: parseFloat(e.target.value) || 0})} min="0" step="0.01" disabled={isSubmitting} className={`${inputClasses} mt-1 disabled:opacity-50`} />
                            </div>
                        </div>

                        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 md:p-8 rounded-[2rem] border border-blue-200 shadow-sm">
                            <h5 className={sectionTitleClasses}>
                                <Calculator size={24} className="mr-2 text-blue-600" />
                                Bill Summary
                            </h5>
                            <div className="space-y-4">
                                <div className="flex justify-between text-base">
                                    <span className="text-gray-600">Net Amount:</span>
                                    <span className="font-bold">Rs. {calculations.netAmount.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-base">
                                    <span className="text-gray-600">Total Discount:</span>
                                    <span className="text-rose-500 font-bold">- Rs. {calculations.totalDiscount.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-base">
                                    <span className="text-gray-600">Total Tax:</span>
                                    <span className="font-bold">Rs. {calculations.totalTax.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-lg font-black pt-4 border-t-2 border-blue-200">
                                    <span className="text-blue-700">Gross Amount:</span>
                                    <span className="text-blue-700">Rs. {calculations.grossAmount.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-base">
                                    <span className="text-gray-600">Advance Payment:</span>
                                    <span className="text-emerald-600 font-bold">Rs. {(Number(formData.advancePayment) || 0).toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-lg font-black pt-4 border-t-2 border-blue-200">
                                    <span className={calculations.remainingBalance > 0 ? 'text-amber-600' : 'text-emerald-600'}>Remaining Balance:</span>
                                    <span className={calculations.remainingBalance > 0 ? 'text-amber-600' : 'text-emerald-600'}>Rs. {calculations.remainingBalance.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-10 pt-8 flex flex-col sm:flex-row justify-end gap-4 border-t-2 border-gray-100">
                        <button type="button" onClick={handleClose} disabled={isSubmitting} className="px-8 py-3.5 bg-white border-2 border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 focus:outline-none focus:ring-4 focus:ring-gray-100 transition-all disabled:opacity-50">
                            Cancel
                        </button>
                        <button type="submit" disabled={isSubmitting || isCreateMode} className="px-10 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-[0_8px_30px_rgb(37,99,235,0.3)] hover:from-blue-700 hover:to-indigo-700 transform hover:-translate-y-1 transition-all disabled:opacity-50 flex items-center gap-3">
                            {isSubmitting ? (
                                'Saving...'
                            ) : (
                                <>
                                    <Save size={20} />
                                    {isEditing ? 'Update Purchase' : 'Save Purchase'}
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default B2BPurchaseForm;
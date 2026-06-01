// src/components/B2BSaleReturn/B2BReturnForm.jsx
import React, { useState, useEffect } from 'react';
import { 
    X, Calendar, RotateCcw, Save, RefreshCw, FileText, AlertCircle
} from 'lucide-react';
import { 
    getNextReturnNumber, getInvoiceByNumber, createReturn, updateReturn,
    getAllReturns
} from '../../services/B2BSaleReturnService';

const B2BReturnForm = ({ returnItem, onSave, onClose }) => {
    const [formData, setFormData] = useState({
        returnNumber: '',
        returnDate: new Date().toISOString().split('T')[0],
        invoiceNumber: '',
        invoiceId: null,
        customerName: '',
        phoneNumber: '',
        reference: '',
        returnReason: '',
        refundMethod: 'Credit Note',
        refundAmount: 0,
        items: []
    });

    const [loadingInvoice, setLoadingInvoice] = useState(false);
    const [loadingReturnNumber, setLoadingReturnNumber] = useState(true);
    const [invoiceError, setInvoiceError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [invoiceFound, setInvoiceFound] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [isLoadingEditData, setIsLoadingEditData] = useState(false);

    // Initialize form for edit mode
    useEffect(() => {
        if (returnItem) {
            console.log('Editing return item:', returnItem);
            setIsEditMode(true);
            loadEditModeData(returnItem);
        } else {
            setIsEditMode(false);
            fetchReturnNumber();
        }
    }, [returnItem]);

    const loadEditModeData = async (returnItem) => {
        setIsLoadingEditData(true);
        try {
            // Fetch all returns for this invoice to calculate correct previously returned
            const allReturns = await getAllReturns();
            const allReturnsArray = Array.isArray(allReturns) ? allReturns : (allReturns?.data || []);
            
            const invoiceNumber = returnItem.InvoiceNumber || returnItem.invoiceNumber || '';
            const currentReturnId = returnItem.Id || returnItem.id;
            
            // Filter returns for the same invoice
            const invoiceReturns = allReturnsArray.filter(
                r => (r.InvoiceNumber || r.invoiceNumber) === invoiceNumber
            );
            
            console.log('All returns for invoice:', invoiceReturns);
            console.log('Current return ID:', currentReturnId);
            
            // Build a map of previously returned quantities per product (excluding current return)
            const previousReturnsMap = {};
            invoiceReturns.forEach(ret => {
                // Skip the current return being edited
                const retId = ret.Id || ret.id;
                if (retId === currentReturnId) return;
                
                (ret.Items || ret.items || []).forEach(retItem => {
                    const desc = (retItem.Description || retItem.description || '').toLowerCase();
                    const qty = retItem.ReturnQuantity || retItem.returnQuantity || 0;
                    previousReturnsMap[desc] = (previousReturnsMap[desc] || 0) + qty;
                });
            });
            
            console.log('Previous returns map (excluding current):', previousReturnsMap);
            
            // Map the return item to form data
            setFormData({
                returnNumber: returnItem.returnNumber || returnItem.ReturnNumber || '',
                returnDate: returnItem.returnDate?.split('T')[0] || returnItem.ReturnDate?.split('T')[0] || new Date().toISOString().split('T')[0],
                invoiceNumber: invoiceNumber,
                invoiceId: returnItem.invoiceId || returnItem.InvoiceId || null,
                customerName: returnItem.customerName || returnItem.CustomerName || '',
                phoneNumber: returnItem.phoneNumber || returnItem.PhoneNumber || '',
                reference: returnItem.reference || returnItem.Reference || '',
                returnReason: returnItem.returnReason || returnItem.ReturnReason || '',
                refundMethod: returnItem.refundMethod || returnItem.RefundMethod || 'Credit Note',
                refundAmount: returnItem.refundAmount || returnItem.RefundAmount || 0,
                items: (returnItem.items || returnItem.Items || []).map(item => {
                    const originalQty = item.originalQuantity || item.OriginalQuantity || 0;
                    const description = (item.description || item.Description || '').toLowerCase();
                    const currentReturnQty = item.returnQuantity || item.ReturnQuantity || 0;
                    
                    // Get previously returned quantity from OTHER returns (excluding this one)
                    const previouslyReturned = previousReturnsMap[description] || 0;
                    
                    // Available = Original Qty - Previously Returned (by other returns)
                    const availableQty = originalQty - previouslyReturned;
                    
                    console.log(`Item: ${description}, Original: ${originalQty}, PrevReturned(others): ${previouslyReturned}, CurrentReturn: ${currentReturnQty}, Available: ${availableQty}`);
                    
                    return {
                        description: item.description || item.Description || '',
                        originalQuantity: originalQty,
                        previouslyReturned: previouslyReturned,
                        availableQuantity: availableQty,
                        returnQuantity: currentReturnQty,
                        unitPrice: item.unitPrice || item.UnitPrice || 0,
                        discountAmount: item.discountAmount || item.DiscountAmount || 0,
                        taxPercent: item.taxPercent || item.TaxPercent || 0
                    };
                })
            });
            
            setInvoiceFound(true);
            setLoadingReturnNumber(false);
        } catch (error) {
            console.error('Error loading edit mode data:', error);
            // Fallback to basic data without previous returns calculation
            setFormData({
                returnNumber: returnItem.returnNumber || returnItem.ReturnNumber || '',
                returnDate: returnItem.returnDate?.split('T')[0] || returnItem.ReturnDate?.split('T')[0] || new Date().toISOString().split('T')[0],
                invoiceNumber: returnItem.invoiceNumber || returnItem.InvoiceNumber || '',
                invoiceId: returnItem.invoiceId || returnItem.InvoiceId || null,
                customerName: returnItem.customerName || returnItem.CustomerName || '',
                phoneNumber: returnItem.phoneNumber || returnItem.PhoneNumber || '',
                reference: returnItem.reference || returnItem.Reference || '',
                returnReason: returnItem.returnReason || returnItem.ReturnReason || '',
                refundMethod: returnItem.refundMethod || returnItem.RefundMethod || 'Credit Note',
                refundAmount: returnItem.refundAmount || returnItem.RefundAmount || 0,
                items: (returnItem.items || returnItem.Items || []).map(item => ({
                    description: item.description || item.Description || '',
                    originalQuantity: item.originalQuantity || item.OriginalQuantity || 0,
                    previouslyReturned: 0,
                    availableQuantity: item.originalQuantity || item.OriginalQuantity || 0,
                    returnQuantity: item.returnQuantity || item.ReturnQuantity || 0,
                    unitPrice: item.unitPrice || item.UnitPrice || 0,
                    discountAmount: item.discountAmount || item.DiscountAmount || 0,
                    taxPercent: item.taxPercent || item.TaxPercent || 0
                }))
            });
            setInvoiceFound(true);
            setLoadingReturnNumber(false);
        } finally {
            setIsLoadingEditData(false);
        }
    };

    const fetchReturnNumber = async () => {
        try {
            const response = await getNextReturnNumber();
            setFormData(prev => ({ ...prev, returnNumber: response.returnNumber }));
        } catch (error) {
            console.error('Error fetching return number:', error);
        } finally {
            setLoadingReturnNumber(false);
        }
    };

    const handleInvoiceNumberChange = async (e) => {
        const invoiceNumber = e.target.value;
        setFormData(prev => ({ ...prev, invoiceNumber }));
        setInvoiceError('');
        setInvoiceFound(false);
        
        if (!invoiceNumber) {
            setFormData(prev => ({
                ...prev,
                invoiceId: null,
                customerName: '',
                phoneNumber: '',
                reference: '',
                items: []
            }));
            return;
        }
        
        setLoadingInvoice(true);
        try {
            const response = await getInvoiceByNumber(invoiceNumber);
            console.log('Invoice API Response:', response);
            
            // Handle different response structures
            let invoiceData;
            if (response.invoice) {
                invoiceData = response.invoice;
            } else if (response.data) {
                invoiceData = response.data;
            } else {
                invoiceData = response;
            }
            
            if (!invoiceData) {
                throw new Error('Invalid invoice data received');
            }
            
            const invId = invoiceData.Id || invoiceData.id;
            const invCustomerName = invoiceData.CustomerName || invoiceData.customerName || '';
            const invPhoneNumber = invoiceData.PhoneNumber || invoiceData.phoneNumber || '';
            const invReference = invoiceData.Reference || invoiceData.reference || '';
            
            const items = invoiceData.Items || invoiceData.items || [];
            
            // For new returns, use the previously returned data from the invoice
            const mappedItems = items.map(item => {
                const description = item.Description || item.description || '';
                const originalQty = item.Quantity || item.quantity || 0;
                const previouslyReturned = item.TotalReturned || item.totalReturned || 0;
                const availableQty = item.AvailableQuantity || item.availableQuantity || (originalQty - previouslyReturned);
                
                console.log(`New Return - Item: ${description}, Original: ${originalQty}, PrevReturned: ${previouslyReturned}, Available: ${availableQty}`);
                
                return {
                    description: description,
                    originalQuantity: originalQty,
                    previouslyReturned: previouslyReturned,
                    availableQuantity: availableQty,
                    returnQuantity: 0,
                    unitPrice: item.UnitPrice || item.unitPrice || 0,
                    discountAmount: item.DiscountAmount || item.discountAmount || 0,
                    taxPercent: item.TaxPercent || item.taxPercent || 0
                };
            });
            
            setFormData(prev => ({
                ...prev,
                invoiceId: invId,
                customerName: invCustomerName,
                phoneNumber: invPhoneNumber,
                reference: invReference,
                items: mappedItems
            }));
            
            setInvoiceFound(true);
            
        } catch (error) {
            console.error('Error fetching invoice:', error);
            setInvoiceError(error.response?.data?.message || error.message || 'Invoice not found');
            setFormData(prev => ({
                ...prev,
                invoiceId: null,
                customerName: '',
                phoneNumber: '',
                reference: '',
                items: []
            }));
        } finally {
            setLoadingInvoice(false);
        }
    };

    const updateReturnQuantity = (index, quantity) => {
        const newItems = [...formData.items];
        const item = newItems[index];
        const qty = parseFloat(quantity) || 0;
        
        // Calculate max allowed based on available before this return
        const maxAllowed = item.availableQuantity;
        
        if (qty > maxAllowed) {
            alert(`Maximum return quantity is ${maxAllowed.toFixed(2)}\n(Purchased: ${item.originalQuantity}, Previously Returned (by others): ${item.previouslyReturned}${isEditMode ? ', Current Return: ' + item.returnQuantity : ''})`);
            newItems[index].returnQuantity = maxAllowed;
            setFormData({ ...formData, items: newItems });
            return;
        }
        
        newItems[index].returnQuantity = qty;
        setFormData({ ...formData, items: newItems });
    };

    const calculateTotals = () => {
        let netRefund = 0;
        let totalTax = 0;
        let totalDiscount = 0;
        
        formData.items.forEach(item => {
            const qty = item.returnQuantity || 0;
            if (qty > 0 && item.originalQuantity > 0) {
                const subtotal = qty * item.unitPrice;
                const discountPerUnit = item.discountAmount / item.originalQuantity;
                const discountForReturn = discountPerUnit * qty;
                const afterDiscount = subtotal - discountForReturn;
                const taxAmount = afterDiscount * (item.taxPercent / 100);
                
                netRefund += afterDiscount;
                totalTax += taxAmount;
                totalDiscount += discountForReturn;
            }
        });
        
        return { netRefund, totalTax, totalDiscount, grossRefund: netRefund + totalTax };
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!formData.invoiceId) {
            alert('Please enter a valid invoice number');
            return;
        }
        
        const itemsWithQuantity = formData.items.filter(item => item.returnQuantity > 0);
        if (itemsWithQuantity.length === 0) {
            alert('Please enter return quantity for at least one item');
            return;
        }
        
        const { grossRefund } = calculateTotals();
        
        const submitData = {
            returnDate: formData.returnDate,
            invoiceId: formData.invoiceId,
            reference: formData.reference || null,
            returnReason: formData.returnReason,
            refundMethod: formData.refundMethod,
            refundAmount: parseFloat(formData.refundAmount) || grossRefund,
            items: itemsWithQuantity.map(item => ({
                description: item.description,
                returnQuantity: item.returnQuantity,
                unitPrice: item.unitPrice,
                discountAmount: item.discountAmount,
                taxPercent: item.taxPercent
            }))
        };
        
        setIsSubmitting(true);
        try {
            if (isEditMode && returnItem?.id) {
                await updateReturn(returnItem.id || returnItem.Id, submitData);
            } else if (isEditMode && returnItem?.Id) {
                await updateReturn(returnItem.Id, submitData);
            } else {
                await createReturn(submitData);
            }
            onSave(submitData);
        } catch (error) {
            console.error('Error saving return:', error);
            const errorMsg = error.response?.data?.message || error.message || 'Unknown error';
            alert('Error saving return: ' + errorMsg);
        } finally {
            setIsSubmitting(false);
        }
    };

    const { netRefund, totalTax, totalDiscount, grossRefund } = calculateTotals();

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm font-['Inter',sans-serif]">
            <div className="bg-white rounded-[2.5rem] w-full max-w-7xl max-h-[90vh] overflow-hidden shadow-2xl border border-orange-200">
                {/* Header */}
                <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-8 py-5 flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-black text-white flex items-center gap-3">
                            <RotateCcw size={28} />
                            {isEditMode ? 'Edit Return' : 'Create New Return'}
                        </h2>
                        <p className="text-orange-50 text-sm font-medium mt-0.5 ml-11">
                            Process B2B sales return and update ledgers
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2.5 hover:bg-white/20 rounded-xl transition-colors">
                        <X size={24} className="text-white" />
                    </button>
                </div>

                {/* Form Body */}
                <form onSubmit={handleSubmit} className="p-8 overflow-y-auto max-h-[calc(90vh-100px)] bg-gradient-to-b from-white to-orange-50/30">
                    
                    {/* Loading overlay for edit mode */}
                    {isLoadingEditData && (
                        <div className="absolute inset-0 bg-white/80 z-10 flex items-center justify-center rounded-[2.5rem]">
                            <div className="text-center">
                                <RefreshCw size={48} className="animate-spin text-orange-500 mx-auto mb-4" />
                                <p className="text-slate-600 font-bold">Loading return data...</p>
                            </div>
                        </div>
                    )}
                    
                    {/* Top Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
                        <div>
                            <label className="block text-xs font-bold text-orange-700 uppercase tracking-wider mb-1.5 ml-1">
                                Return No (Auto)
                            </label>
                            <input 
                                type="text" 
                                value={loadingReturnNumber ? 'Generating...' : formData.returnNumber} 
                                disabled 
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed font-mono text-sm" 
                            />
                        </div>
                        
                        <div>
                            <label className="block text-xs font-bold text-orange-700 uppercase tracking-wider mb-1.5 ml-1">
                                Original Bill No <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <FileText size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-500" />
                                <input 
                                    type="text" 
                                    value={formData.invoiceNumber} 
                                    onChange={handleInvoiceNumberChange}
                                    placeholder="Enter Bill No..."
                                    required
                                    disabled={isEditMode}
                                    className={`w-full pl-12 pr-4 py-3 bg-white border rounded-xl outline-none transition-all shadow-sm
                                        ${invoiceFound ? 'border-emerald-400 ring-1 ring-emerald-200' : 
                                          invoiceError ? 'border-rose-400 ring-1 ring-rose-200' : 
                                          'border-orange-200 focus:ring-2 focus:ring-orange-400 focus:border-orange-400'}
                                        ${isEditMode ? 'bg-slate-50 text-slate-500' : 'text-slate-800'}`}
                                />
                            </div>
                            {loadingInvoice && (
                                <p className="text-orange-600 text-xs mt-1 flex items-center gap-1">
                                    <RefreshCw size={12} className="animate-spin" /> Verifying bill...
                                </p>
                            )}
                            {invoiceError && (
                                <p className="text-rose-500 text-xs mt-1 flex items-center gap-1">
                                    <AlertCircle size={12} /> {invoiceError}
                                </p>
                            )}
                            {invoiceFound && (
                                <p className="text-emerald-600 text-xs mt-1">✓ Bill verified successfully</p>
                            )}
                        </div>
                        
                        <div>
                            <label className="block text-xs font-bold text-orange-700 uppercase tracking-wider mb-1.5 ml-1">
                                Customer
                            </label>
                            <input 
                                type="text" 
                                value={formData.customerName} 
                                disabled 
                                placeholder="Auto-fills on valid bill"
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed placeholder:text-slate-400" 
                            />
                        </div>
                        
                        <div>
                            <label className="block text-xs font-bold text-orange-700 uppercase tracking-wider mb-1.5 ml-1">
                                Return Date <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-500" />
                                <input 
                                    type="date" 
                                    value={formData.returnDate} 
                                    onChange={(e) => setFormData({...formData, returnDate: e.target.value})} 
                                    required 
                                    className="w-full pl-12 pr-4 py-3 bg-white border border-orange-200 rounded-xl outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 text-slate-800 shadow-sm" 
                                />
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
                        <div>
                            <label className="block text-xs font-bold text-orange-700 uppercase tracking-wider mb-1.5 ml-1">
                                Reason for Return
                            </label>
                            <input 
                                type="text" 
                                value={formData.returnReason} 
                                onChange={(e) => setFormData({...formData, returnReason: e.target.value})}
                                placeholder="e.g. Expired items, damaged box..."
                                className="w-full px-4 py-3 bg-white border border-orange-200 rounded-xl outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 text-slate-800 shadow-sm" 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-orange-700 uppercase tracking-wider mb-1.5 ml-1">
                                Reference
                            </label>
                            <input 
                                type="text" 
                                value={formData.reference} 
                                disabled
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed" 
                            />
                        </div>
                    </div>

                    {/* Items Table */}
                    <div className="bg-white rounded-2xl p-5 mb-6 shadow-sm border border-orange-100">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-black text-orange-700 uppercase tracking-wider">
                                Select Items to Return
                            </h3>
                            <span className="text-xs text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                                Available = Purchased - Prev. Return {isEditMode && '(by other returns)'}
                            </span>
                        </div>
                        
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-orange-50 border-y border-orange-200">
                                    <tr>
                                        <th className="px-3 py-3 text-left text-xs font-black text-orange-700 uppercase">Product</th>
                                        <th className="px-3 py-3 text-center text-xs font-black text-orange-700 uppercase w-20">Purchased</th>
                                        <th className="px-3 py-3 text-center text-xs font-black text-orange-700 uppercase w-20">Prev. Return</th>
                                        <th className="px-3 py-3 text-center text-xs font-black text-orange-700 uppercase w-24">Available</th>
                                        <th className="px-3 py-3 text-center text-xs font-black text-orange-700 uppercase w-24">Return Qty</th>
                                        <th className="px-3 py-3 text-right text-xs font-black text-orange-700 uppercase w-24">Unit Price</th>
                                        <th className="px-3 py-3 text-right text-xs font-black text-orange-700 uppercase w-24">Discount</th>
                                        <th className="px-3 py-3 text-right text-xs font-black text-orange-700 uppercase w-20">Tax %</th>
                                        <th className="px-3 py-3 text-right text-xs font-black text-orange-700 uppercase w-28">Total Refund</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-orange-100">
                                    {formData.items.length === 0 ? (
                                        <tr>
                                            <td colSpan="9" className="px-4 py-12 text-center text-slate-400">
                                                <FileText size={48} className="mx-auto mb-3 opacity-30" />
                                                <p className="font-medium text-slate-500">Please verify a bill to load products.</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        formData.items.map((item, index) => {
                                            const qty = item.returnQuantity || 0;
                                            const subtotal = qty * (item.unitPrice || 0);
                                            const discountPerUnit = item.originalQuantity > 0 ? (item.discountAmount || 0) / item.originalQuantity : 0;
                                            const discountForReturn = discountPerUnit * qty;
                                            const afterDiscount = subtotal - discountForReturn;
                                            const taxAmount = afterDiscount * ((item.taxPercent || 0) / 100);
                                            const total = afterDiscount + taxAmount;
                                            
                                            return (
                                                <tr key={index} className="hover:bg-orange-50/30 transition-colors">
                                                    <td className="px-3 py-3 font-medium text-slate-800 text-sm">{item.description}</td>
                                                    <td className="px-3 py-3 text-center text-slate-600">{item.originalQuantity || 0}</td>
                                                    <td className="px-3 py-3 text-center text-orange-600 font-medium">{item.previouslyReturned || 0}</td>
                                                    <td className="px-3 py-3 text-center">
                                                        <span className={`font-bold ${item.availableQuantity > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                                                            {item.availableQuantity || 0}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <input 
                                                            type="number" 
                                                            value={qty || ''} 
                                                            onChange={(e) => updateReturnQuantity(index, e.target.value)}
                                                            min="0" 
                                                            max={item.availableQuantity || 0}
                                                            step="0.01"
                                                            className={`w-full px-2 py-2 bg-white border rounded-lg text-center outline-none transition-all text-sm font-bold
                                                                ${item.availableQuantity > 0 
                                                                    ? 'border-orange-200 focus:border-orange-400 focus:ring-1 focus:ring-orange-400 text-orange-700' 
                                                                    : 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'}`}
                                                        />
                                                    </td>
                                                    <td className="px-3 py-3 text-right text-slate-700">Rs. {(item.unitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}</td>
                                                    <td className="px-3 py-3 text-right text-rose-500">Rs. {discountForReturn.toLocaleString('en-IN', { minimumFractionDigits: 0 })}</td>
                                                    <td className="px-3 py-3 text-right text-slate-500">{item.taxPercent || 0}%</td>
                                                    <td className="px-3 py-3 text-right font-bold text-orange-700">Rs. {total.toLocaleString('en-IN', { minimumFractionDigits: 0 })}</td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Summary Section */}
                    <div className="flex justify-end">
                        <div className="w-full lg:w-96 bg-gradient-to-br from-orange-50 to-amber-50 rounded-2xl p-6 border border-orange-200 shadow-sm">
                            <h4 className="text-sm font-black text-orange-700 uppercase tracking-wider mb-4">Refund Summary</h4>
                            <div className="space-y-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600 font-medium">Total Net Refund</span>
                                    <span className="text-slate-800 font-bold text-lg">Rs. {netRefund.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600 font-medium">Total Discount</span>
                                    <span className="text-rose-500 font-medium">- Rs. {totalDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-600 font-medium">Total Tax (VAT/GST)</span>
                                    <span className="text-slate-800 font-bold">+ Rs. {totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between items-center pt-3 border-t-2 border-orange-200">
                                    <span className="text-orange-700 font-black text-lg">Total Refund</span>
                                    <span className="text-orange-700 font-black text-xl">Rs. {grossRefund.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Form Actions */}
                    <div className="flex justify-end gap-4 mt-6 pt-4 border-t-2 border-orange-100">
                        <button 
                            type="button" 
                            onClick={onClose} 
                            className="px-8 py-3.5 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all shadow-sm"
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit" 
                            disabled={isSubmitting || !invoiceFound || isLoadingEditData}
                            className="px-8 py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white font-black rounded-xl hover:from-orange-600 hover:to-amber-600 shadow-lg shadow-orange-500/30 transition-all flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? (
                                <>
                                    <RefreshCw size={20} className="animate-spin" /> Processing...
                                </>
                            ) : (
                                <>
                                    <Save size={20} /> {isEditMode ? 'Update Return' : 'Confirm Return & Update Ledgers'}
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default B2BReturnForm;
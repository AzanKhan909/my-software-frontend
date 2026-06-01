// src/Components/Purchases/SupplierDetails.jsx
import React, { useState, useRef, useEffect } from 'react';
import { Truck, ChevronRight, Phone, Building, User } from 'lucide-react';

const SupplierDetails = ({ 
    formData, 
    isEditing, 
    suppliers, 
    selectedSupplier, 
    onFormChange, 
    onSupplierUpdate, 
    onNextStep,
    getSupplierDisplayName,
    getSupplierContact,
    getSupplierAddress
}) => {
    const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
    const [supplierSearchQuery, setSupplierSearchQuery] = useState('');
    const dropdownRef = useRef(null);
    const supplierInputRef = useRef(null);

    const inputClasses = "w-full px-3 py-2.5 sm:px-4 sm:py-3 mt-1 bg-white border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 transition-all duration-300 shadow-sm text-sm font-bold text-slate-800";
    const labelClasses = "block text-xs sm:text-sm font-bold text-orange-900 ml-1 mb-1";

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

    const filteredSuppliers = suppliers.filter(supplier => {
        const name = getSupplierDisplayName(supplier).toLowerCase();
        const contact = getSupplierContact(supplier);
        const query = (supplierSearchQuery || formData.Supplier).toLowerCase();
        return name.includes(query) || contact.includes(formData.Supplier);
    }).slice(0, 8);

    const handleSupplierSelect = (supplier) => {
        const updatedFormData = {
            ...formData,
            Supplier: getSupplierDisplayName(supplier),
            Contact: getSupplierContact(supplier),
            Address: getSupplierAddress(supplier)
        };
        onSupplierUpdate(updatedFormData, supplier);
        setSupplierSearchQuery('');
        setShowSupplierDropdown(false);
    };

    const handleSupplierNameChange = (e) => {
        const value = e.target.value;
        const updatedFormData = { ...formData, Supplier: value };
        onFormChange(e);
        setSupplierSearchQuery(value);
        setShowSupplierDropdown(true);
        
        if (!value && selectedSupplier) {
            const clearedFormData = { ...updatedFormData, Contact: '', Address: '' };
            onSupplierUpdate(clearedFormData, null);
        }
    };

    const handleSupplierNameBlur = () => {
        setTimeout(() => {
            setShowSupplierDropdown(false);
        }, 200);
    };

    const handleContactChange = (e) => {
        const val = (e.target.value || '').replace(/\D/g, '').slice(0, 11);
        const updatedFormData = { ...formData, Contact: val };
        
        const matchingSupplier = suppliers.find(s => getSupplierContact(s) === val);
        if (matchingSupplier && getSupplierDisplayName(matchingSupplier) !== formData.Supplier) {
            updatedFormData.Supplier = getSupplierDisplayName(matchingSupplier);
            updatedFormData.Address = getSupplierAddress(matchingSupplier);
            onSupplierUpdate(updatedFormData, matchingSupplier);
        } else {
            onSupplierUpdate(updatedFormData, selectedSupplier);
        }
    };

    return (
        <div className="bg-white p-4 sm:p-6 md:p-10 rounded-2xl sm:rounded-[2.5rem] shadow-[0_8px_30px_rgb(234,88,12,0.04)] border border-orange-100/50">
            <h3 className="text-lg sm:text-xl font-extrabold text-orange-900 flex flex-wrap items-center mb-4 sm:mb-6 border-b border-orange-200/50 pb-2 sm:pb-3">
                <Truck size={24} className="text-orange-500 mr-2"/> Step 1: Supplier & Bill Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div>
                    <label className={labelClasses}>Bill No*</label>
                    <input 
                        type="text" 
                        name="BillNo" 
                        required 
                        value={formData.BillNo} 
                        onChange={onFormChange} 
                        className={`${inputClasses} ${isEditing ? 'bg-slate-100 cursor-not-allowed opacity-70 border-slate-200' : ''}`}
                        placeholder="Enter Bill No"
                        readOnly={isEditing}
                        title={isEditing ? "Bill Number cannot be changed during Edit." : ""}
                    />
                </div>
                
                {/* Supplier Name with Autocomplete */}
                <div className="relative">
                    <label className={labelClasses}>Supplier*</label>
                    <div className="relative">
                        <input 
                            ref={supplierInputRef}
                            type="text" 
                            name="Supplier" 
                            required 
                            value={formData.Supplier} 
                            onChange={handleSupplierNameChange}
                            onFocus={() => {
                                setSupplierSearchQuery(formData.Supplier);
                                setShowSupplierDropdown(true);
                            }}
                            onBlur={handleSupplierNameBlur}
                            className={`${inputClasses} pl-10 mt-0`}
                            placeholder="Type to search existing suppliers..." 
                            autoComplete="off"
                        />
                        
                        {/* Supplier Dropdown */}
                        {showSupplierDropdown && filteredSuppliers.length > 0 && (
                            <div 
                                ref={dropdownRef}
                                className="absolute top-full left-0 right-0 mt-1 bg-white border border-orange-200 rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto"
                            >
                                {filteredSuppliers.map((supplier) => {
                                    const displayName = getSupplierDisplayName(supplier);
                                    const contact = getSupplierContact(supplier);
                                    const address = getSupplierAddress(supplier);
                                    const totalBills = supplier.totalBills || supplier.TotalBills || supplier.purchaseCount || supplier.PurchaseCount || 0;
                                    
                                    return (
                                        <div
                                            key={supplier.id || supplier.Id || supplier.supplierId || supplier.SupplierId || Math.random()}
                                            onClick={() => handleSupplierSelect(supplier)}
                                            className="px-4 py-3 hover:bg-orange-50 cursor-pointer border-b border-orange-50 last:border-0 transition-colors"
                                        >
                                            <div className="flex items-start justify-between">
                                                <div className="flex-1">
                                                    <p className="font-bold text-slate-800">{displayName}</p>
                                                    {contact && (
                                                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                                            <Phone size={12} /> {contact}
                                                        </p>
                                                    )}
                                                    {address && (
                                                        <p className="text-xs text-slate-500 flex items-start gap-1 mt-0.5">
                                                            <Building size={12} className="mt-0.5 flex-shrink-0" /> 
                                                            <span className="line-clamp-1">{address}</span>
                                                        </p>
                                                    )}
                                                </div>
                                                {totalBills > 0 && (
                                                    <span className="text-[10px] bg-orange-100 text-orange-700 px-2 py-1 rounded-full font-bold ml-2 flex-shrink-0">
                                                        {totalBills} purchase{totalBills !== 1 ? 's' : ''}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        
                        {/* No results message */}
                        {showSupplierDropdown && supplierSearchQuery && filteredSuppliers.length === 0 && (
                            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-orange-200 rounded-xl shadow-lg z-50 p-4 text-center">
                                <p className="text-slate-500 text-sm">No existing suppliers found</p>
                                <p className="text-xs text-slate-400 mt-1">New supplier will be created</p>
                            </div>
                        )}
                    </div>
                    {selectedSupplier && (
                        <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
                            <User size={12} /> Existing supplier selected
                        </p>
                    )}
                </div>
                
                <div>
                    <label className={labelClasses}>Contact* (Max 11 Digits)</label>
                    <div className="relative">
                        <input 
                            type="text" 
                            name="Contact" 
                            required 
                            value={formData.Contact} 
                            onChange={handleContactChange} 
                            placeholder="03001234567" 
                            maxLength={11}
                            className={`${inputClasses} pl-10 mt-0 ${selectedSupplier ? 'bg-orange-50/50' : ''}`}
                        />
                    </div>
                </div>
                
                <div><label className={labelClasses}>Bill Date*</label><input type="date" name="BillDate" required value={formData.BillDate} onChange={onFormChange} className={inputClasses} /></div>
                <div><label className={labelClasses}>Due Date*</label><input type="date" name="DueDate" required value={formData.DueDate} onChange={onFormChange} className={inputClasses} /></div>
                <div>
                    <label className={labelClasses}>Payment Status</label>
                    <select name="PaymentStatus" value={formData.PaymentStatus} onChange={onFormChange} className={inputClasses}>
                        <option value="Pending">Pending</option>
                        <option value="Partial">Partial</option>
                        <option value="Paid">Paid</option>
                    </select>
                </div>
                <div className="md:col-span-2 lg:col-span-3">
                    <label className={labelClasses}>Address</label>
                    <div className="relative">
                        <input 
                            type="text" 
                            name="Address" 
                            value={formData.Address} 
                            onChange={onFormChange} 
                            className={`${inputClasses} pl-10 mt-0 ${selectedSupplier ? 'bg-orange-50/50' : ''}`}
                            placeholder="Supplier Address" 
                        />
                    </div>
                </div>
            </div>

            <div className="flex justify-end pt-8">
                <button onClick={onNextStep} className="w-full sm:w-auto bg-gradient-to-r from-orange-500 to-amber-500 text-white px-6 sm:px-10 py-3 sm:py-4 rounded-xl sm:rounded-2xl text-base sm:text-lg font-black flex justify-center items-center gap-2 sm:gap-3 shadow-[0_8px_30px_rgb(234,88,12,0.3)] hover:from-orange-600 hover:to-amber-600 transform hover:-translate-y-1 transition-all duration-300">
                    Next: Item Categorization <ChevronRight size={24} className="w-5 h-5 sm:w-6 sm:h-6"/>
                </button>
            </div>
        </div>
    );
};

export default SupplierDetails;
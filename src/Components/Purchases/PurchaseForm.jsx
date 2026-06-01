// src/Components/Purchases/PurchaseForm.jsx
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import SupplierDetails from './SupplierDetails';
import CategorySelection from './CategorySelection';
import ItemEntry from './ItemEntry';
import { getCategories, getSubCategories, getProducts } from '../../services/InventoryService';
import { getAccounts, getBankAccounts } from '../../services/FinancialService';
import { getInventorySuppliers } from '../../services/SupplierService';

const generateUniqueBillNo = () => {
    const datePart = new Date().getFullYear().toString().slice(-2) + (new Date().getMonth() + 1).toString().padStart(2, '0');
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    return `BILL-${datePart}-${randomPart}`;
};

const PurchaseForm = ({ selectedPurchase, onSave, onCancel }) => {
    const isEditing = !!selectedPurchase;
    
    // ==========================================
    // STATE MANAGEMENT
    // ==========================================
    const [step, setStep] = useState(1);
    
    // Move outside component or wrap in useMemo to avoid stale closure issues
    const initialForm = useMemo(() => ({
        BillNo: generateUniqueBillNo(), 
        BillDate: new Date().toISOString().split('T')[0], 
        DueDate: new Date().toISOString().split('T')[0], 
        Supplier: '', 
        Contact: '', 
        Address: '', 
        PaidAmount: 0, 
        PaymentStatus: 'Pending', 
        PaymentAccountId: '', 
        paymentAccountDisplay: '' 
    }), []);
    
    const [formData, setFormData] = useState(initialForm);

    // Supplier state
    const [suppliers, setSuppliers] = useState([]);
    const [selectedSupplier, setSelectedSupplier] = useState(null);

    const [categories, setCategories] = useState([]);
    const [subCategories, setSubCategories] = useState([]);
    const [selectedCat, setSelectedCat] = useState(null);
    const [selectedSubCat, setSelectedSubCat] = useState(null);
    
    const [products, setProducts] = useState([]); 
    const [accounts, setAccounts] = useState([]); 
    const [bankAccounts, setBankAccounts] = useState([]);
    
    const [items, setItems] = useState([]);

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

    // ==========================================
    // INITIALIZATION & EDIT MAPPING
    // ==========================================

    // 1. Fetch initial data on mount
    useEffect(() => { 
        const fetchInitialData = async () => {
            try {
                const [catRes, prodRes, accRes, bankRes, suppliersRes] = await Promise.all([
                    getCategories(), 
                    getProducts(),
                    getAccounts().catch(() => ({ data: { success: false, data: [] } })), 
                    getBankAccounts().catch(() => ({ data: { success: false, data: [] } })),
                    getInventorySuppliers().catch((err) => {
                        console.error("Supplier Fetch Error:", err);
                        return { data: { success: false, data: [] } };
                    })
                ]);
                
                setCategories(catRes.data || []);
                setProducts(prodRes.data || []);
                
                if (accRes && accRes.data && accRes.data.success) {
                    setAccounts(accRes.data.data || []);
                }

                if (bankRes && bankRes.data && bankRes.data.success) {
                    setBankAccounts(bankRes.data.data || []);
                }

                const rawSupplierData = suppliersRes.data || suppliersRes; 
                let suppliersList = [];
                
                if (Array.isArray(rawSupplierData)) {
                    suppliersList = rawSupplierData;
                } else if (rawSupplierData.success) {
                    const d = rawSupplierData.data;
                    suppliersList = Array.isArray(d) ? d : (d.suppliers || d.Suppliers || []);
                } else if (rawSupplierData.suppliers) {
                    suppliersList = rawSupplierData.suppliers;
                }

                setSuppliers(suppliersList);
            } catch (error) { 
                console.error("Failed to load data", error); 
            }
        };

        fetchInitialData(); 
    }, []);

    // 2. Map form data and items when selectedPurchase changes
    useEffect(() => {
        if (selectedPurchase) {
            setFormData({
                BillNo: selectedPurchase.billNo || selectedPurchase.BillNo || '',
                BillDate: selectedPurchase.billDate ? selectedPurchase.billDate.split('T')[0] : (selectedPurchase.BillDate ? selectedPurchase.BillDate.split('T')[0] : new Date().toISOString().split('T')[0]),
                DueDate: selectedPurchase.dueDate ? selectedPurchase.dueDate.split('T')[0] : (selectedPurchase.DueDate ? selectedPurchase.DueDate.split('T')[0] : new Date().toISOString().split('T')[0]),
                Supplier: selectedPurchase.supplier || selectedPurchase.Supplier || '',
                Contact: selectedPurchase.contact || selectedPurchase.Contact || '',
                Address: selectedPurchase.address || selectedPurchase.Address || '',
                PaidAmount: selectedPurchase.paidAmount || selectedPurchase.PaidAmount || 0,
                PaymentStatus: selectedPurchase.paymentStatus || selectedPurchase.PaymentStatus || 'Pending',
                PaymentAccountId: '', 
                paymentAccountDisplay: '',
                InvoicePicture: selectedPurchase.invoicePicture || selectedPurchase.InvoicePicture || null 
            });

            const existingItems = selectedPurchase.items || selectedPurchase.Items || [];
            const mappedItems = existingItems.map(item => ({
                Category: item.category || item.Category || "Uncategorized",
                SubCategory: item.subCategory || item.SubCategory || "General",
                Description: item.description || item.Description || item.name || item.Name || "Unnamed Item",
                Name: item.description || item.Description || item.name || item.Name || "Unnamed Item",
                AccountId: item.accountId || item.AccountId || '',
                TaxAccountId: item.taxAccountId || item.TaxAccountId || '',
                DiscountAccountId: item.discountAccountId || item.DiscountAccountId || '',
                ReferenceNo: item.referenceNo || item.ReferenceNo || null,
                Quantity: item.quantity || item.Quantity || 1,
                UOM: item.uom || item.UOM || "pcs",
                UnitPrice: item.unitPrice || item.UnitPrice || 0,
                DiscountAmount: item.discountAmount || item.DiscountAmount || 0,
                RetailPrice: item.retailPrice || item.RetailPrice || 0,
                TaxRate: item.taxRate || item.TaxRate || 0,
                OutputTax: item.outputTax || item.OutputTax || 0,
                NetAmount: item.netAmount || item.NetAmount || 0,
                TaxAmount: item.taxAmount || item.TaxAmount || 0,
                Amount: item.amount || item.Amount || 0
            }));
            setItems(mappedItems);
        } else {
            setFormData(initialForm);
            setItems([]);
            setSelectedCat(null);
            setSelectedSubCat(null);
        }
    }, [selectedPurchase, initialForm]);

    

// 3. Auto-pick Category and SubCategory AFTER categories are loaded and items are set
    useEffect(() => {
        if (isEditing && items.length > 0 && categories.length > 0 && !selectedCat) {
            const firstItem = items[0];
            
            let targetCategory = firstItem.Category;
            let targetSubCategory = firstItem.SubCategory;

            // 🔥 FIX: If missing or Uncategorized, look it up in the loaded products array
            if ((!targetCategory || targetCategory === "Uncategorized") && products.length > 0) {
                const desc = firstItem.Description || firstItem.Name;
                const matchedProduct = products.find(p => 
                    (p.Name || p.name)?.toLowerCase() === desc?.toLowerCase()
                );
                
                if (matchedProduct) {
                    targetCategory = matchedProduct.Category || matchedProduct.category || targetCategory;
                    targetSubCategory = matchedProduct.SubCategory || matchedProduct.subCategory || targetSubCategory;
                }
            }
            
            // Now attempt to match and set the category
            if (targetCategory && targetCategory !== "Uncategorized") {
                const matchingCat = categories.find(c => 
                    (c.Name || c.name)?.toLowerCase() === targetCategory.toLowerCase()
                );
                
                if (matchingCat) {
                    setSelectedCat(matchingCat);
                    
                    // Fetch subcategories for the matched category
                    getSubCategories(matchingCat.CID || matchingCat.cid).then(subRes => {
                        const subs = subRes.data || [];
                        setSubCategories(subs);
                        
                        if (targetSubCategory && targetSubCategory !== "General") {
                            const matchingSub = subs.find(s => 
                                (s.Name || s.name)?.toLowerCase() === targetSubCategory.toLowerCase()
                            );
                            if (matchingSub) {
                                setSelectedSubCat(matchingSub);
                            }
                        }
                    }).catch(err => console.error("Failed to restore subcategory:", err));
                }
            }
        }
    }, [isEditing, items, categories, products, selectedCat]); // 🔥 Added 'products' to dependency array

    // ==========================================
    // HANDLER FUNCTIONS
    // ==========================================
    const handleCategorySelect = async (cat) => {
        setSelectedCat(cat);
        try {
            const subRes = await getSubCategories(cat.CID);
            setSubCategories(subRes.data || []);
            setSelectedSubCat(null);
        } catch (error) { console.error(error); }
    };

    const handleFormChange = (e) => {
        let { name, value } = e.target;
        if (name === 'PaidAmount') {
            value = parseFloat(value) || 0;
        }
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSupplierUpdate = (updatedFormData, supplier) => {
        setFormData(updatedFormData);
        if (supplier) setSelectedSupplier(supplier);
    };

    // ==========================================
    // BILL CALCULATIONS
    // ==========================================
    const totalNetAmount = items.reduce((sum, item) => sum + ((parseFloat(item.Quantity) * parseFloat(item.UnitPrice)) || 0), 0);
    const totalDiscountAmount = items.reduce((sum, item) => sum + (parseFloat(item.DiscountAmount) || 0), 0);
    const netAfterDiscount = totalNetAmount - totalDiscountAmount;
    
    const taxGroups = items.reduce((acc, item) => {
        if (item.TaxRate > 0) {
            if (!acc[item.TaxRate]) acc[item.TaxRate] = 0;
            acc[item.TaxRate] += item.TaxAmount || 0;
        }
        return acc;
    }, {});
    
    const totalTaxAmount = items.reduce((sum, item) => {
        const qty = parseFloat(item.Quantity) || 0;
        const cost = parseFloat(item.UnitPrice) || 0;
        const discount = parseFloat(item.DiscountAmount) || 0;
        const taxRate = parseFloat(item.TaxRate) || 0;
        const net = qty * cost;
        const afterDiscount = net - discount;
        return sum + (afterDiscount * taxRate / 100);
    }, 0);
    
    const totalGrossAmount = netAfterDiscount + totalTaxAmount;
    const remaining = totalGrossAmount - (parseFloat(formData.PaidAmount) || 0);

    // ==========================================
    // SUBMIT
    // ==========================================
    const handleSubmit = async (submitData, file, removeExistingImage) => {
        if (items.length === 0) {
            return alert("Please add at least one item.");
        }

        const paidAmountVal = parseFloat(formData.PaidAmount) || 0;
        if (paidAmountVal > 0) {
            if (!formData.PaymentAccountId) {
                return alert("You have entered a Paid Amount. Please select a valid Bank/Cash Account.");
            }
            
            const pCode = formData.PaymentAccountId.toString();
            const usedBankCodes = bankAccounts.map(b => (b.NominalCode || b.nominalCode)?.toString());
            if (usedBankCodes.includes(pCode)) {
                return alert("This Account Code is blocked for this selection. Please select an eligible account.");
            }
        }

        const finalSubmitData = submitData || new FormData();
        Object.keys(formData).forEach(key => {
            if (key !== 'PaymentAccountId' && key !== 'paymentAccountDisplay' && key !== 'InvoicePicture') {
                finalSubmitData.append(key, formData[key]);
            }
        });
        
        if (formData.PaymentAccountId) {
            finalSubmitData.set('PaymentAccountId', formData.PaymentAccountId);
        } else {
            finalSubmitData.delete('PaymentAccountId'); 
        }

        finalSubmitData.set('PaidAmount', paidAmountVal); 
        finalSubmitData.set('TotalAmount', totalGrossAmount.toFixed(2));
        finalSubmitData.set('Remaining', remaining.toFixed(2));
        finalSubmitData.set('ItemsJson', JSON.stringify(items));
        
        if (file) {
            finalSubmitData.set('InvoiceFile', file);
        } else if (removeExistingImage) {
            finalSubmitData.set('RemoveInvoicePicture', true);
        }

        try {
            await onSave(finalSubmitData, formData.BillNo, isEditing);
        } catch (err) {
            console.error("Submission failed:", err);
            if (err.response && err.response.data) {
                alert(`Failed to save: ${err.response.data.message || err.response.data.title || 'Validation error'}`);
            } else {
                alert("An unexpected network error occurred.");
            }
        }
    };

    return (
        <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 flex flex-col items-center bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-orange-100 via-slate-50 to-amber-200 relative overflow-hidden font-['Inter',sans-serif]">
            
            <div className="absolute top-0 left-0 w-96 h-96 bg-orange-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-96 h-96 bg-amber-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>

            <div className="w-full max-w-7xl relative z-10">
                <button onClick={onCancel} className="group mb-6 flex items-center gap-2 text-black hover:text-orange-700 font-semibold transition-colors duration-300">
                    <div className="bg-white/60 p-2 rounded-lg group-hover:bg-orange-100 transition-colors shadow-sm">
                        <ArrowLeft className="w-5 h-5 transform group-hover:-translate-x-1 transition-transform" />
                    </div>
                    Back to Purchases
                </button>

                <div className="bg-white/80 backdrop-blur-xl rounded-[2.5rem] shadow-2xl w-full flex flex-col overflow-hidden animate-fade-in-up border border-white">
                    
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center px-6 sm:px-10 py-6 sm:py-8 border-b border-orange-50 bg-white/50 z-10 shrink-0 gap-4 sm:gap-0">
                        <div>
                            <span className="inline-block mb-3 py-1 px-3 rounded-full bg-gradient-to-r from-orange-100 to-amber-100 text-orange-800 text-[10px] sm:text-xs font-bold tracking-wider border border-orange-200 shadow-sm">
                                {isEditing ? `UPDATING BILL: ${formData.BillNo}` : 'STEP-BY-STEP PURCHASE WIZARD'}
                            </span>
                            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-orange-950 flex items-center gap-2 sm:gap-3">
                                <ShoppingBag className="text-orange-500 w-8 h-8 sm:w-10 sm:h-10" />
                                {isEditing ? 'Edit Purchase Bill' : 'New Purchase Registration'}
                            </h2>
                        </div>
                    </div>

                    <div className="p-4 sm:p-6 md:p-10 flex-1">
                        <div className="w-full mx-auto space-y-6 sm:space-y-8">
                            
                            {/* STEP 1: SUPPLIER DETAILS */}
                            {step === 1 && (
                                <SupplierDetails
                                    formData={formData}
                                    isEditing={isEditing}
                                    suppliers={suppliers}
                                    selectedSupplier={selectedSupplier}
                                    onFormChange={handleFormChange}
                                    onSupplierUpdate={handleSupplierUpdate}
                                    onNextStep={() => {
                                        if(!formData.Supplier || !formData.Contact || !formData.BillNo) {
                                            return alert("Please fill Bill No, Supplier, and Contact fields.");
                                        }
                                        setStep(2);
                                    }}
                                    getSupplierDisplayName={getSupplierDisplayName}
                                    getSupplierContact={getSupplierContact}
                                    getSupplierAddress={getSupplierAddress}
                                />
                            )}

                            {/* STEP 2: CATEGORY & SUBCATEGORY SELECTION */}
                            {step === 2 && (
                                <CategorySelection
                                    categories={categories}
                                    subCategories={subCategories}
                                    selectedCat={selectedCat}
                                    selectedSubCat={selectedSubCat}
                                    isEditing={isEditing}
                                    onCategorySelect={handleCategorySelect}
                                    onSubCategorySelect={setSelectedSubCat}
                                    onCategoriesUpdate={setCategories}
                                    onSubCategoriesUpdate={setSubCategories}
                                    onBack={() => setStep(1)}
                                    onNext={() => setStep(3)}
                                />
                            )}

                            {/* STEP 3: ITEM ENTRY, BILL QUEUE & FINANCIALS */}
                            {step === 3 && (
                                <ItemEntry
                                    formData={formData}
                                    isEditing={isEditing}
                                    selectedCat={selectedCat}
                                    selectedSubCat={selectedSubCat}
                                    products={products}
                                    accounts={accounts}
                                    bankAccounts={bankAccounts}
                                    items={items}
                                    setItems={setItems}
                                    onFormChange={handleFormChange}
                                    onBack={() => setStep(2)}
                                    onSubmit={handleSubmit}
                                    onCancel={onCancel}
                                    totalNetAmount={totalNetAmount}
                                    totalDiscountAmount={totalDiscountAmount}
                                    netAfterDiscount={netAfterDiscount}
                                    taxGroups={taxGroups}
                                    totalTaxAmount={totalTaxAmount}
                                    totalGrossAmount={totalGrossAmount}
                                    remaining={remaining}
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PurchaseForm;
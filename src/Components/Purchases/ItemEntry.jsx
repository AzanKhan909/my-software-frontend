// src/Components/Purchases/ItemEntry.jsx
import React, { useState, useMemo } from 'react';
import { 
    Plus, Trash2, Save, CheckCircle, Calculator, Pencil,
    Download, Upload, Info, Box, Eye, X, Tag, FileSpreadsheet
} from 'lucide-react';
import * as XLSX from 'xlsx'; 
import { savePurchase } from '../../services/PurchaseService';

const ItemEntry = ({
    formData,
    isEditing,
    selectedCat,
    selectedSubCat,
    products,
    accounts,
    bankAccounts,
    items,
    setItems,
    onFormChange,
    onBack,
    onSubmit,
    onCancel,
    totalNetAmount,
    totalDiscountAmount,
    netAfterDiscount,
    taxGroups,
    totalTaxAmount,
    totalGrossAmount,
    remaining
}) => {
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [file, setFile] = useState(null);
    const [previewImage, setPreviewImage] = useState(null);
    const [removeExistingImage, setRemoveExistingImage] = useState(false);
    
    const initialDraftItem = {
        Name: '', Barcode: '', AccountId: '', accountDisplay: '', TaxAccountId: '', taxAccountDisplay: '', 
        DiscountAccountId: '', discountAccountDisplay: '',
        Quantity: 1, UnitOfMeasure: 'pcs', CostPrice: '', RetailPrice: '', InputTax: '', OutputTax: '',
        DiscountAmount: 0
    };
    const [itemForm, setItemForm] = useState(initialDraftItem);

    const inputClasses = "w-full px-3 py-2.5 sm:px-4 sm:py-3 mt-1 bg-white border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 transition-all duration-300 shadow-sm text-sm font-bold text-slate-800";
    const labelClasses = "block text-xs sm:text-sm font-bold text-orange-900 ml-1 mb-1";
    const sectionTitleClasses = "text-lg sm:text-xl font-extrabold text-orange-900 flex flex-wrap items-center mb-4 sm:mb-6 border-b border-orange-200/50 pb-2 sm:pb-3";

    const formatTaxForSelect = (val) => {
        if (val === undefined || val === null || val === '') return '';
        const str = val.toString().toUpperCase().replace('%', '').replace('NO TAX', '0').replace('NO VAT', '0');
        return parseFloat(str) || '';
    };

    const availablePaymentAccounts = useMemo(() => {
        const usedBankCodes = bankAccounts.map(b => (b.NominalCode || b.nominalCode)?.toString());
        return accounts.filter(acc => !usedBankCodes.includes((acc.Code || acc.code)?.toString()));
    }, [accounts, bankAccounts]);

    // ✅ Fix #1: Memoized product filtering with limit
    const filteredProducts = useMemo(() => {
        if (!itemForm.Name) return [];
        const search = itemForm.Name.toLowerCase();
        return products
            .filter(p => p.Name.toLowerCase().includes(search))
            .slice(0, 20); // Limit to 20 results for performance
    }, [itemForm.Name, products]);

    const handleSelectProduct = (product) => {
        setItemForm({
            ...itemForm,
            Name: product.Name,
            Barcode: product.Barcode || '',
            UnitOfMeasure: product.UnitOfMeasure || 'pcs',
            CostPrice: product.CostPrice ?? '',
            RetailPrice: product.RetailPrice ?? '',
            InputTax: formatTaxForSelect(product.InputTax),
            OutputTax: formatTaxForSelect(product.OutputTax),
            DiscountAmount: 0
        });
        setShowSuggestions(false);
    };

    const handleQueueItem = () => {
        if (!itemForm.Name || itemForm.CostPrice === '' || itemForm.RetailPrice === '' || !itemForm.AccountId) {
            return alert("Name, Nominal Account Code, Cost Price, and Retail Price are mandatory fields!");
        }

        const qty = parseFloat(itemForm.Quantity) || 1;
        const cost = parseFloat(itemForm.CostPrice) || 0;
        const discount = parseFloat(itemForm.DiscountAmount) || 0;
        
        const inputTaxRate = parseFloat(itemForm.InputTax) || 0;
        const outputTaxRate = parseFloat(itemForm.OutputTax) || 0;

        if ((inputTaxRate > 0 || outputTaxRate > 0) && !itemForm.TaxAccountId) {
            return alert("Tax Account Code is mandatory when Input Tax or Output Tax is greater than 0.");
        }

        if (parseFloat(itemForm.DiscountAmount) > 0 && !itemForm.DiscountAccountId) {
            return alert("Discount Account Code is mandatory when Discount Amount is greater than 0.");
        }
        
        const net = qty * cost;
        const afterDiscount = net - discount;
        const taxAmt = afterDiscount * (inputTaxRate / 100);
        const gross = afterDiscount + taxAmt;

        const payload = {
            Category: selectedCat?.Name || "Uncategorized",
            SubCategory: selectedSubCat?.Name || "General",
            Description: itemForm.Name, 
            Name: itemForm.Name, 
            AccountId: parseInt(itemForm.AccountId), 
            TaxAccountId: (inputTaxRate > 0 || outputTaxRate > 0) && itemForm.TaxAccountId ? parseInt(itemForm.TaxAccountId) : null,
            DiscountAccountId: (parseFloat(itemForm.DiscountAmount) > 0) && itemForm.DiscountAccountId ? parseInt(itemForm.DiscountAccountId) : null,
            ReferenceNo: itemForm.Barcode?.trim() || null,
            Quantity: qty,
            UOM: itemForm.UnitOfMeasure,
            UnitPrice: cost,
            DiscountAmount: discount,
            RetailPrice: parseFloat(itemForm.RetailPrice) || 0,
            TaxRate: inputTaxRate,
            OutputTax: outputTaxRate,
            NetAmount: net,
            TaxAmount: taxAmt,
            Amount: gross
        };

        setItems([...items, payload]);
        // ✅ Fix #2: Reset form with initialDraftItem (clears Tax/Discount displays) but keep UOM
        setItemForm({ 
            ...initialDraftItem, 
            UnitOfMeasure: itemForm.UnitOfMeasure 
        }); 
    };
    
    const removeItemRow = (index) => setItems(items.filter((_, i) => i !== index));

    const handleEditItemRow = (index) => {
        const itemToEdit = items[index];
        const accToEdit = accounts.find(a => (a.Code || a.code) == itemToEdit.AccountId);
        const taxAccToEdit = accounts.find(a => (a.Code || a.code) == itemToEdit.TaxAccountId);
        const discountAccEdit = accounts.find(a => (a.Code || a.code) == itemToEdit.DiscountAccountId); 
        
        setItemForm({
            Name: itemToEdit.Name || '',
            Barcode: itemToEdit.ReferenceNo || '',
            AccountId: itemToEdit.AccountId || '', 
            accountDisplay: accToEdit ? `${accToEdit.Code || accToEdit.code} - ${accToEdit.Name || accToEdit.name}` : (itemToEdit.AccountId || ''),
            TaxAccountId: itemToEdit.TaxAccountId || '',
            taxAccountDisplay: taxAccToEdit ? `${taxAccToEdit.Code || taxAccToEdit.code} - ${taxAccToEdit.Name || taxAccToEdit.name}` : (itemToEdit.TaxAccountId || ''),
            DiscountAccountId: itemToEdit.DiscountAccountId || '', 
            discountAccountDisplay: discountAccEdit ? `${discountAccEdit.Code || discountAccEdit.code} - ${discountAccEdit.Name || discountAccEdit.name}` : (itemToEdit.DiscountAccountId || ''), 
            Quantity: itemToEdit.Quantity || 1,
            UnitOfMeasure: itemToEdit.UOM || 'pcs',
            CostPrice: itemToEdit.UnitPrice ?? '',
            RetailPrice: itemToEdit.RetailPrice ?? '',
            InputTax: formatTaxForSelect(itemToEdit.TaxRate),
            OutputTax: formatTaxForSelect(itemToEdit.OutputTax),
            DiscountAmount: itemToEdit.DiscountAmount || 0
        });
        removeItemRow(index);
    };

    const downloadDemo = (type) => {
        let data = [
            {
                Name: "Heavy Duty Hammer", Barcode: "123456789", Quantity: 50, UoM: "pcs",
                CostPrice: 250.00, DiscountAmount: 0, InputTax: 18, RetailPrice: 400.00, OutputTax: 18
            },
            {
                Name: "PVC Pipe 2 inch", Barcode: "987654321", Quantity: 100, UoM: "pcs",
                CostPrice: 50.00, DiscountAmount: 5, InputTax: 0, RetailPrice: 80.00, OutputTax: 0
            }
        ];
        
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
        XLSX.writeFile(wb, "Demo_Bill_Items.xlsx");
    };

    const processExcel = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const confirmMsg = "Does your Excel match the Demo layout?\n\n🚨 MANDATORY COLUMNS: Name, CostPrice, RetailPrice\n⚪ OPTIONAL COLUMNS: Barcode, Quantity, UoM, DiscountAmount, InputTax, OutputTax\n\n💡 NOTE: These items will be directly added to your current Bill Queue.";
            
        if (!window.confirm(confirmMsg)) {
            e.target.value = null;
            return;
        }

        const reader = new FileReader();
        reader.onload = (evt) => {
            const workbook = XLSX.read(evt.target.result, { type: 'binary', cellDates: true });
            const sheetName = workbook.SheetNames[0];
            const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { raw: false, dateNF: 'yyyy-MM-dd' });
            
            if(data.length === 0) {
                alert("The Excel file is empty or headers do not match.");
                return;
            }

            const mappedData = data.map(row => {
                const qty = parseFloat(row.Quantity) || 1;
                const cost = parseFloat(row.CostPrice) || 0;
                const discount = parseFloat(row.DiscountAmount) || 0;
                const inputTaxRate = parseFloat(row.InputTax) || 0;
                const outputTaxRate = parseFloat(row.OutputTax) || 0;
                
                const net = qty * cost;
                const afterDiscount = net - discount;
                const taxAmt = afterDiscount * (inputTaxRate / 100);
                const gross = afterDiscount + taxAmt;

                return {
                    Category: selectedCat?.Name || "Uncategorized",
                    SubCategory: selectedSubCat?.Name || "General",
                    Description: row.Name || "Unnamed Item", 
                    Name: row.Name || "Unnamed Item", 
                    ReferenceNo: row.Barcode?.toString().trim() || null,
                    Quantity: qty,
                    UOM: row.UoM || "pcs",
                    UnitPrice: cost,
                    DiscountAmount: discount,
                    RetailPrice: parseFloat(row.RetailPrice) || 0,
                    TaxRate: inputTaxRate,
                    OutputTax: outputTaxRate,
                    NetAmount: net,
                    TaxAmount: taxAmt,
                    Amount: gross
                };
            });
            
            setItems([...items, ...mappedData]);
        };
        reader.readAsBinaryString(file);
        e.target.value = null; 
    };

    return (
        <div className="space-y-6 sm:space-y-8 bg-white p-4 sm:p-6 md:p-10 rounded-2xl sm:rounded-[2.5rem] shadow-[0_8px_30px_rgb(234,88,12,0.04)] border border-orange-100/50">
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-orange-50/50 border border-orange-100 p-4 sm:p-5 rounded-2xl shadow-inner gap-3 sm:gap-0">
                <span className="flex flex-wrap items-center gap-2 sm:gap-3 font-black text-orange-900 text-sm sm:text-lg">
                    <CheckCircle size={20} className="text-orange-500 sm:w-6 sm:h-6"/> 
                    <span className="hidden sm:inline">Hierarchy Locked:</span>
                    <span className="bg-white text-orange-700 px-3 py-1 sm:px-4 sm:py-1.5 rounded-lg sm:rounded-xl border border-orange-200 shadow-sm text-xs sm:text-sm">
                        {selectedCat ? `${selectedCat.Name} > ${selectedSubCat?.Name || 'General'}` : 'Mixed / Editing Existing / Master Import'}
                    </span>
                </span>
                <button type="button" onClick={onBack} className="text-xs sm:text-sm font-bold text-amber-600 underline hover:text-amber-800 transition-colors">Change Category</button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
                {/* Left Side: Draft Form */}
                <div className="lg:col-span-2 space-y-6 sm:space-y-8">
                    
                    <div className="flex items-start sm:items-center gap-2 bg-orange-50 text-orange-800 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-orange-100">
                        <Info size={18} className="shrink-0 text-orange-500 mt-0.5 sm:mt-0" />
                        <p className="text-xs sm:text-sm font-bold">Fields marked with <span className="text-rose-500">*</span> are mandatory. All other fields are optional.</p>
                    </div>

                    <div className="bg-gradient-to-br from-orange-50/60 to-transparent p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-orange-100 shadow-sm">
                        <h5 className={sectionTitleClasses}><Tag size={18} className="mr-2 text-orange-600 sm:w-5 sm:h-5"/> Item Identification</h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                            
                            <div className="sm:col-span-2 relative">
                                <label className={labelClasses}>Product Name <span className="text-rose-500">*</span></label>
                                <input 
                                    type="text" 
                                    value={itemForm.Name} 
                                    onChange={(e) => {
                                        setItemForm({...itemForm, Name: e.target.value});
                                        setShowSuggestions(true);
                                    }} 
                                    onFocus={() => setShowSuggestions(true)}
                                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                                    className={inputClasses} 
                                    placeholder="Type to search existing products..." 
                                    autoComplete="off"
                                />
                                {showSuggestions && itemForm.Name && (
                                    <div className="absolute z-50 w-full mt-1 bg-white border border-orange-200 rounded-xl shadow-[0_10px_40px_rgba(234,88,12,0.1)] max-h-48 overflow-y-auto custom-scrollbar overflow-x-hidden">
                                        {/* ✅ Using memoized filteredProducts instead of inline filter */}
                                        {filteredProducts.map(p => (
                                            <div 
                                                key={p.PID} 
                                                className="px-4 py-2.5 hover:bg-orange-50 cursor-pointer border-b border-orange-50 last:border-0 flex justify-between items-center transition-colors"
                                                onClick={() => handleSelectProduct(p)}
                                            >
                                                <span className="text-sm font-bold text-slate-700">{p.Name}</span>
                                                <div className="flex gap-2">
                                                    <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">Cost: Rs. {p.CostPrice}</span>
                                                    <span className="text-[10px] font-black text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-100">Stock: {p.Quantity}</span>
                                                </div>
                                            </div>
                                        ))}
                                        {filteredProducts.length === 0 && (
                                            <div className="px-4 py-3 text-sm font-bold text-slate-400 text-center">No existing products found. Adding as new.</div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="sm:col-span-2 relative">
                                <label className={labelClasses}>Nominal Account Code (Expense) <span className="text-rose-500">*</span></label>
                                <input 
                                    type="text" 
                                    list="accountsList" 
                                    required 
                                    placeholder="Type code or account name (e.g. 5000)..." 
                                    value={itemForm.accountDisplay || ''} 
                                    onChange={(e) => {
                                        const val = e.target.value; 
                                        const match = val.match(/(\d+)/); 
                                        const extractedCode = match ? match[1] : '';
                                        setItemForm({...itemForm, accountDisplay: val, AccountId: extractedCode});
                                    }} 
                                    className={inputClasses}
                                />
                                <datalist id="accountsList">
                                    {accounts.map(acc => (
                                        <option key={acc.Code || acc.code} value={`${acc.Code || acc.code} - ${acc.Name || acc.name} (${acc.Category || acc.category})`} />
                                    ))}
                                </datalist>
                            </div>

                            <div>
                                <label className={labelClasses}>Barcode <span className="text-orange-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                <input type="text" value={itemForm.Barcode} onChange={e=>setItemForm({...itemForm, Barcode: e.target.value})} className={`${inputClasses} font-mono`} placeholder="Scan or type" />
                            </div>
                            <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                <div>
                                    <label className={labelClasses}>Quantity</label>
                                    <input type="number" value={itemForm.Quantity} onChange={e=>setItemForm({...itemForm, Quantity: e.target.value})} className={inputClasses} min="1" />
                                </div>
                                <div>
                                    <label className={labelClasses}>UoM</label>
                                    <select value={itemForm.UnitOfMeasure} onChange={e=>setItemForm({...itemForm, UnitOfMeasure: e.target.value})} className={inputClasses}>
                                        <option value="pcs">Pieces</option>
                                        <option value="kg">KG</option>
                                        <option value="ltr">Liters</option>
                                        <option value="box">Box</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-gradient-to-br from-amber-50/50 to-transparent p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-amber-100 shadow-sm">
                        <h5 className={sectionTitleClasses.replace('text-orange-900', 'text-amber-900').replace('border-orange-200/50', 'border-amber-200/50')}><Calculator size={18} className="mr-2 text-amber-600 sm:w-5 sm:h-5"/> Pricing & Taxes</h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                            <div>
                                <label className={labelClasses.replace('text-orange-900', 'text-amber-900')}>Cost Price <span className="text-rose-500">*</span></label>
                                <div className="relative mt-1">
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 sm:pl-4 text-amber-600 font-bold text-sm">Rs.</span>
                                    <input type="number" value={itemForm.CostPrice} onChange={e=>setItemForm({...itemForm, CostPrice: e.target.value})} className={`${inputClasses} pl-10 sm:pl-12 mt-0 border-amber-200 focus:ring-amber-500 focus:border-amber-500`} placeholder="0.00" />
                                </div>
                            </div>
                            <div>
                                <label className={labelClasses.replace('text-orange-900', 'text-amber-900')}>Retail Price <span className="text-rose-500">*</span></label>
                                <div className="relative mt-1">
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 sm:pl-4 text-amber-600 font-bold text-sm">Rs.</span>
                                    <input type="number" value={itemForm.RetailPrice} onChange={e=>setItemForm({...itemForm, RetailPrice: e.target.value})} className={`${inputClasses} pl-10 sm:pl-12 mt-0 bg-white border-amber-300 ring-amber-100 shadow-inner focus:ring-amber-500 focus:border-amber-500`} placeholder="0.00" />
                                </div>
                            </div>
                            <div>
                                <label className={labelClasses.replace('text-orange-900', 'text-amber-900')}>Input Tax (%) <span className="text-amber-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                <input type="number" step="0.01" value={itemForm.InputTax} onChange={e=>setItemForm({...itemForm, InputTax: e.target.value})} className={`${inputClasses} border-amber-200 focus:ring-amber-500 focus:border-amber-500`} placeholder="e.g. 18" />
                            </div>
                            <div>
                                <label className={labelClasses.replace('text-orange-900', 'text-amber-900')}>Output Tax (%) <span className="text-amber-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                <input type="number" step="0.01" value={itemForm.OutputTax} onChange={e=>setItemForm({...itemForm, OutputTax: e.target.value})} className={`${inputClasses} border-amber-200 focus:ring-amber-500 focus:border-amber-500`} placeholder="e.g. 18" />
                            </div>

                            <div className="sm:col-span-2">
                                <label className={labelClasses.replace('text-orange-900', 'text-amber-900')}>Discount Amount (Rs.) <span className="text-amber-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                <div className="relative mt-1">
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 sm:pl-4 text-rose-500 font-bold text-sm">Rs.</span>
                                    <input 
                                        type="number" 
                                        step="0.01" 
                                        min="0"
                                        value={itemForm.DiscountAmount || ''} 
                                        onChange={e=>setItemForm({...itemForm, DiscountAmount: e.target.value})} 
                                        className={`${inputClasses} pl-10 sm:pl-12 mt-0 border-rose-200 focus:ring-rose-400 focus:border-rose-400`} 
                                        placeholder="0.00" 
                                    />
                                </div>
                                <p className="text-[10px] text-slate-400 mt-1 ml-1">Flat discount in rupees for this item</p>
                            </div>

                            <div className="sm:col-span-2 relative">
                                <label className={labelClasses.replace('text-orange-900', 'text-amber-900')}>
                                    Discount Account Code {(parseFloat(itemForm.DiscountAmount) > 0) ? <span className="text-rose-500">*</span> : <span className="text-amber-400 font-normal text-[10px] sm:text-xs">(Optional)</span>}
                                </label>
                                <input 
                                    type="text" 
                                    list="accountsList" 
                                    placeholder="e.g. 4100 - Discount Received..." 
                                    value={itemForm.discountAccountDisplay || ''} 
                                    required={parseFloat(itemForm.DiscountAmount) > 0}
                                    onChange={(e) => {
                                        const val = e.target.value; 
                                        const match = val.match(/(\d+)/);
                                        const extractedCode = match ? match[1] : '';
                                        setItemForm({...itemForm, discountAccountDisplay: val, DiscountAccountId: extractedCode});
                                    }} 
                                    className={`${inputClasses} border-amber-200 focus:ring-amber-500 focus:border-amber-500`}
                                />
                            </div>
                            
                            <div className="sm:col-span-2 relative">
                                <label className={labelClasses.replace('text-orange-900', 'text-amber-900')}>
                                    Tax Account Code {(parseFloat(itemForm.InputTax) > 0 || parseFloat(itemForm.OutputTax) > 0) ? <span className="text-rose-500">*</span> : <span className="text-amber-400 font-normal text-[10px] sm:text-xs">(Optional)</span>}
                                </label>
                                <input 
                                    type="text" 
                                    list="accountsList" 
                                    placeholder="Select VAT/Tax Nominal Code..." 
                                    value={itemForm.taxAccountDisplay || ''} 
                                    onChange={(e) => {
                                        const val = e.target.value; 
                                        const match = val.match(/(\d+)/);
                                        const extractedCode = match ? match[1] : '';
                                        setItemForm({...itemForm, taxAccountDisplay: val, TaxAccountId: extractedCode});
                                    }} 
                                    className={`${inputClasses} border-amber-200 focus:ring-amber-500 focus:border-amber-500`}
                                />
                            </div>
                        </div>
                    </div>

                    <button type="button" onClick={handleQueueItem} className="w-full py-3 sm:py-4 bg-white border-2 border-dashed border-orange-400 text-orange-700 rounded-xl sm:rounded-2xl text-base sm:text-lg font-black flex justify-center items-center gap-2 hover:bg-orange-50 hover:border-orange-500 transition-all duration-300 shadow-sm hover:shadow-md transform hover:-translate-y-1">
                        <Plus size={20} className="sm:w-6 sm:h-6" strokeWidth={3}/> Add to Bill
                    </button>

                    <div className="bg-gradient-to-br from-slate-900 to-orange-950 rounded-2xl sm:rounded-[2rem] p-5 sm:p-6 text-center shadow-[0_10px_40px_rgba(234,88,12,0.2)] text-white relative overflow-hidden mt-6">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500 rounded-full mix-blend-screen filter blur-3xl opacity-20 pointer-events-none"></div>
                        <div className="absolute bottom-0 left-0 w-32 h-32 bg-orange-500 rounded-full mix-blend-screen filter blur-3xl opacity-20 pointer-events-none"></div>
                        
                        <h4 className="text-base sm:text-lg font-black mb-1 flex justify-center items-center gap-2 relative z-10"><Upload size={18} className="text-amber-400 sm:w-5 sm:h-5"/> Bulk Add Items via Excel</h4>
                        
                        <div className="bg-white/5 backdrop-blur-md p-3 sm:p-4 rounded-xl border border-white/10 text-left mb-4 sm:mb-5 shadow-inner relative z-10">
                            <p className="text-[10px] sm:text-[11px] font-black text-rose-400 uppercase tracking-wider mb-1.5 border-b border-white/10 pb-1">🚨 Mandatory Columns</p>
                            <p className="text-[11px] sm:text-xs text-white font-bold mb-3">Name, CostPrice, RetailPrice</p>
                            
                            <p className="text-[10px] sm:text-[11px] font-black text-amber-300 uppercase tracking-wider mb-1.5 border-b border-white/10 pb-1">⚪ Optional Columns</p>
                            <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                                Barcode, Quantity, UoM, DiscountAmount, InputTax, OutputTax. <br/><br/>
                                <span className="text-orange-300 font-bold">Taxes:</span> Leave empty for 0%, or type just the number (e.g. 18).
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 relative z-10">
                            <button type="button" onClick={()=>downloadDemo()} className="w-full bg-white/10 hover:bg-white/20 text-white px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-black transition-all flex justify-center items-center gap-2 border border-white/20"><Download size={16}/> Demo Template</button>
                            <label className="w-full bg-gradient-to-r from-orange-500 to-amber-500 text-white px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-black cursor-pointer hover:from-orange-600 hover:to-amber-600 shadow-md transition-all flex justify-center items-center gap-2 border border-white/10">
                                <Upload size={16}/> Import File
                                <input type="file" accept=".xlsx, .xls" onChange={processExcel} className="hidden" />
                            </label>
                        </div>
                    </div>
                </div>

                {/* Right Side: Bill Queue Table */}
                <div className="bg-gradient-to-br from-orange-50/50 to-white border border-orange-100 rounded-2xl sm:rounded-[2rem] p-4 sm:p-6 flex flex-col shadow-inner min-h-[400px]">
                    <h4 className="text-sm sm:text-base font-black text-orange-950 mb-3 sm:mb-4 border-b border-orange-100 pb-2 sm:pb-3 flex items-center justify-between uppercase tracking-wide">
                        <span>Current Bill Items</span> 
                        <span className="bg-orange-100 text-orange-800 border border-orange-200 px-2 sm:px-3 py-0.5 sm:py-1 rounded-md sm:rounded-lg text-xs sm:text-sm shadow-sm">{items.length}</span>
                    </h4>
                    
                    <div className="flex-1 overflow-y-auto space-y-2 sm:space-y-3 custom-scrollbar pr-1 sm:pr-2">
                        {items.map((p, idx) => (
                            <div key={idx} className="bg-white p-3 rounded-xl border border-orange-100 flex flex-col text-xs sm:text-sm shadow-sm transition-all hover:border-amber-300 hover:shadow-md">
                                <div className="flex justify-between items-start mb-2 border-b border-orange-50 pb-2">
                                    <div>
                                        <span className="font-bold text-orange-900 pr-2">{p.Name}</span>
                                        <div className="flex flex-col gap-1 mt-1">
                                            <span className="text-[10px] text-slate-500 font-mono">Acc: {p.AccountId}</span>
                                            {p.TaxRate > 0 && p.TaxAccountId && <span className="text-[10px] text-rose-500 font-mono">Tax Acc: {p.TaxAccountId}</span>}
                                            {p.DiscountAmount > 0 && (
                                                <>
                                                    <span className="text-[10px] text-rose-500 font-mono">Discount: Rs. {p.DiscountAmount.toFixed(2)}</span>
                                                    {p.DiscountAccountId && <span className="text-[10px] text-emerald-500 font-mono">Disc Acc: {p.DiscountAccountId}</span>}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button type="button" onClick={() => handleEditItemRow(idx)} className="text-slate-300 hover:text-blue-500 transition-colors" title="Edit Item">
                                            <Pencil size={16}/>
                                        </button>
                                        <button type="button" onClick={() => removeItemRow(idx)} className="text-slate-300 hover:text-red-500 transition-colors" title="Remove Item">
                                            <Trash2 size={16}/>
                                        </button>
                                    </div>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-amber-700 font-black bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">{p.Quantity} <span className="text-[10px]">{p.UOM}</span></span>
                                    <span className="font-bold text-emerald-600">Rs. {p.Amount.toFixed(2)}</span>
                                </div>
                            </div>
                        ))}
                        {items.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full text-orange-300 space-y-2 sm:space-y-3 mt-10">
                                <Box size={32} className="sm:w-10 sm:h-10 opacity-50"/>
                                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-center">No Items Added</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Financials & Upload Section */}
            <form id="purchaseForm" onSubmit={(e) => {
                e.preventDefault();
                onSubmit(null, file, removeExistingImage);
            }} className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gradient-to-br from-orange-50 to-amber-50 p-6 rounded-3xl border border-orange-200 mt-8">
                <div>
                    <label className="block text-xs font-bold tracking-wide text-orange-800 uppercase mb-3">
                        Upload Invoice Image/Document (Optional)
                    </label>
                    
                    <input 
                        type="file" 
                        id="invoiceImageInput"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => {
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
                                setFile(selectedFile);
                                setRemoveExistingImage(false);
                            }
                        }}
                        className="w-full text-sm text-slate-500 file:mr-4 file:py-3 file:px-6 file:rounded-xl file:border border-orange-200 file:text-sm file:font-bold file:bg-white file:text-orange-600 hover:file:bg-orange-100 file:cursor-pointer file:shadow-sm file:transition-colors mb-3" 
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Accepted formats: PDF, JPG, JPEG, PNG (Max 10MB)</p>
                    
                    {file && (
                        <div className="flex flex-col gap-2 mb-3">
                            <div className="bg-white p-2 rounded-lg border border-orange-100 text-xs text-slate-600">
                                <span className="font-bold">{file.name}</span> ({(file.size / 1024).toFixed(2)} KB)
                            </div>
                            <div className="flex gap-2">
                                <button 
                                    type="button" 
                                    onClick={() => {
                                        const fileURL = URL.createObjectURL(file);
                                        window.open(fileURL, '_blank');
                                    }} 
                                    className="flex-1 py-2 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 flex justify-center items-center gap-2 transition-colors"
                                >
                                    <Eye size={16} /> Open in New Tab
                                </button>
                                <button 
                                    type="button" 
                                    onClick={() => { 
                                        setFile(null); 
                                        document.getElementById('invoiceImageInput').value = ''; 
                                    }} 
                                    className="py-2 px-4 bg-rose-100 text-rose-600 rounded-xl text-sm font-semibold hover:bg-rose-200 flex justify-center items-center gap-2 transition-colors"
                                >
                                    <Trash2 size={16} /> Remove
                                </button>
                            </div>
                        </div>
                    )}

                    {!file && formData.InvoicePicture && !removeExistingImage && (
                        <div className="flex flex-col gap-2 mb-3">
                            <div className="bg-white p-2 rounded-lg border border-orange-100 text-xs text-slate-600">
                                <span className="font-bold">Saved document available</span>
                            </div>
                            <div className="flex gap-2">
                                <button 
                                    type="button" 
                                    onClick={() => {
                                        if (formData.InvoicePicture) {
                                            try {
                                                const byteCharacters = atob(formData.InvoicePicture);
                                                if (byteCharacters.startsWith('%PDF')) {
                                                    const byteNumbers = new Array(byteCharacters.length);
                                                    for (let i = 0; i < byteCharacters.length; i++) {
                                                        byteNumbers[i] = byteCharacters.charCodeAt(i);
                                                    }
                                                    const byteArray = new Uint8Array(byteNumbers);
                                                    const blob = new Blob([byteArray], { type: 'application/pdf' });
                                                    const url = URL.createObjectURL(blob);
                                                    window.open(url, '_blank');
                                                    return;
                                                }
                                                const firstByte = byteCharacters.charCodeAt(0);
                                                const secondByte = byteCharacters.charCodeAt(1);
                                                if (firstByte === 0x89 && secondByte === 0x50) {
                                                    const byteNumbers = new Array(byteCharacters.length);
                                                    for (let i = 0; i < byteCharacters.length; i++) {
                                                        byteNumbers[i] = byteCharacters.charCodeAt(i);
                                                    }
                                                    const byteArray = new Uint8Array(byteNumbers);
                                                    const blob = new Blob([byteArray], { type: 'image/png' });
                                                    const url = URL.createObjectURL(blob);
                                                    window.open(url, '_blank');
                                                    return;
                                                }
                                                if (firstByte === 0xFF && secondByte === 0xD8) {
                                                    const byteNumbers = new Array(byteCharacters.length);
                                                    for (let i = 0; i < byteCharacters.length; i++) {
                                                        byteNumbers[i] = byteCharacters.charCodeAt(i);
                                                    }
                                                    const byteArray = new Uint8Array(byteNumbers);
                                                    const blob = new Blob([byteArray], { type: 'image/jpeg' });
                                                    const url = URL.createObjectURL(blob);
                                                    window.open(url, '_blank');
                                                    return;
                                                }
                                                window.open(`data:image/jpeg;base64,${formData.InvoicePicture}`, '_blank');
                                            } catch (e) {
                                                window.open(`data:image/jpeg;base64,${formData.InvoicePicture}`, '_blank');
                                            }
                                        }
                                    }} 
                                    className="flex-1 py-2 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 flex justify-center items-center gap-2 transition-colors"
                                >
                                    <Eye size={16} /> View Saved Document
                                </button>
                                <button 
                                    type="button" 
                                    onClick={() => setRemoveExistingImage(true)} 
                                    className="py-2 px-4 bg-rose-100 text-rose-600 rounded-xl text-sm font-semibold hover:bg-rose-200 flex justify-center items-center gap-2 transition-colors"
                                >
                                    <Trash2 size={16} /> Delete Saved
                                </button>
                            </div>
                        </div>
                    )}

                    {!file && removeExistingImage && formData.InvoicePicture && (
                        <p className="text-xs text-rose-500 font-bold mb-3 flex items-center gap-1">
                            <Trash2 size={14}/> Existing document will be permanently deleted upon saving.
                        </p>
                    )}
                </div>
                
                <div className="space-y-4 bg-white/80 p-5 rounded-2xl border border-orange-200 backdrop-blur-sm shadow-sm">
                    <div className="flex justify-between items-center text-slate-500">
                        <span className="text-sm font-bold uppercase tracking-wide">Net Amount:</span>
                        <span className="text-lg font-bold">Rs. {totalNetAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>

                    <div className="flex justify-between items-center text-slate-500">
                        <span className="text-sm font-bold uppercase tracking-wide">Total Discount:</span>
                        <span className="text-lg font-bold text-rose-500">- Rs. {totalDiscountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>

                    <div className="flex justify-between items-center text-slate-500">
                        <span className="text-sm font-bold uppercase tracking-wide">Net After Discount:</span>
                        <span className="text-lg font-bold text-indigo-600">Rs. {netAfterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>

                    {Object.keys(taxGroups).length > 0 ? (
                        Object.entries(taxGroups).map(([rate, amount]) => (
                            <div key={rate} className="flex justify-between items-center text-slate-500">
                                <span className="text-sm font-bold uppercase tracking-wide">VAT/Tax ({rate}%):</span>
                                <span className="text-lg font-bold">Rs. {amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        ))
                    ) : (
                        <div className="flex justify-between items-center text-slate-500">
                            <span className="text-sm font-bold uppercase tracking-wide">Total Tax:</span>
                            <span className="text-lg font-bold">Rs. 0.00</span>
                        </div>
                    )}

                    <div className="flex justify-between items-center border-t border-orange-100 pt-3">
                        <span className="text-sm font-bold text-slate-800 uppercase tracking-wide">Gross Amount:</span>
                        <span className="text-2xl font-black text-emerald-600">Rs. {totalGrossAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center pt-2 gap-2">
                        <span className="text-sm font-bold text-slate-500 uppercase tracking-wide">Initial Paid Amount:</span>
                        
                        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                            <input 
                                type="text" 
                                list="paymentAccountsList" 
                                placeholder="Bank/Cash Account..." 
                                disabled={parseFloat(formData.PaidAmount) <= 0}
                                required={parseFloat(formData.PaidAmount) > 0}
                                value={formData.paymentAccountDisplay || ''} 
                                onChange={(e) => {
                                    const val = e.target.value; 
                                    const match = val.match(/(\d+)/);
                                    const code = match ? match[1] : '';
                                    onFormChange({ target: { name: 'paymentAccountDisplay', value: val } });
                                    onFormChange({ target: { name: 'PaymentAccountId', value: code } });
                                }} 
                                className="w-full sm:w-48 border-orange-200 rounded-xl py-2 px-3 text-sm font-bold outline-none focus:border-orange-400 border bg-white text-slate-700 shadow-inner"
                            />
                            <datalist id="paymentAccountsList">
                                {availablePaymentAccounts.map(acc => (
                                <option key={acc.Code || acc.code} value={`${acc.Code || acc.code} - ${acc.Name || acc.name}`} />
                                ))}
                            </datalist>

                            <div className="relative w-full sm:w-auto">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-500 font-bold text-sm">Rs.</span>
                                <input 
                                    type="number" 
                                    step="0.01" 
                                    name="PaidAmount" 
                                    value={formData.PaidAmount} 
                                    onChange={onFormChange} 
                                    className="w-full sm:w-32 lg:w-40 border-orange-200 rounded-xl py-2 pl-9 pr-3 text-right font-black outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-500/20 border bg-white text-lg text-slate-700 shadow-inner" 
                                />
                            </div>
                        </div>
                    </div>
                    
                    <div className="flex justify-between items-center border-t border-orange-200 pt-4">
                        <span className="text-sm font-bold text-slate-800 uppercase tracking-wide">Remaining Balance:</span>
                        <span className={`text-2xl font-black ${remaining > 0 ? 'text-red-500' : 'text-emerald-500'}`}>Rs. {remaining.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                </div>
            </form>

            <div className="px-6 sm:px-10 py-6 sm:py-8 border-t border-orange-50 bg-white/50 flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-4 shrink-0 z-10 w-full">
                <button type="button" onClick={onCancel} className="w-full sm:w-auto px-6 sm:px-8 py-3.5 bg-white border-2 border-orange-100 text-orange-700 font-bold rounded-xl hover:bg-orange-50 focus:outline-none focus:ring-4 focus:ring-orange-100 transition-all text-sm sm:text-base shadow-sm">
                    Cancel
                </button>
                <button type="submit" form="purchaseForm" className="w-full sm:w-auto flex justify-center items-center gap-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white px-6 sm:px-10 py-3.5 rounded-xl font-black shadow-[0_8px_30px_rgb(234,88,12,0.3)] transition-all transform hover:-translate-y-1 text-sm sm:text-base">
                    <Save size={18} className="sm:w-5 sm:h-5" /> {isEditing ? 'Save Changes' : `Save Purchase Bill`}
                </button>
            </div>
        </div>
    );
};

export default ItemEntry;
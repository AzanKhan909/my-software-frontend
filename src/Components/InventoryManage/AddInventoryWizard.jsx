// src/components/AddInventoryWizard.jsx
import React, { useState, useEffect } from 'react';
import { 
    X, Upload, Plus, ChevronRight, Save, Download, CheckCircle, 
    PackageSearch, Trash2, Tag, Box, Layers, Receipt, Search, Info, Building2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { 
    getCategories, addCategory, deleteCategory, addBulkCategories,
    getSubCategories, addSubCategory, deleteSubCategory, addBulkSubCategories,
    getLocations, addLocation, addBulkProducts, addProduct, updateProduct
} from '../../services/InventoryService';

export default function AddInventoryWizard({ onClose, onSuccess, editItem = null }) {
    const isEditing = !!editItem;
    const [step, setStep] = useState(isEditing ? 2 : 1);
    
    const [categories, setCategories] = useState([]);
    const [subCategories, setSubCategories] = useState([]);
    const [locations, setLocations] = useState([]);
    
    const [selectedCat, setSelectedCat] = useState(null);
    const [selectedSubCat, setSelectedSubCat] = useState(null);
    
    const [newCatName, setNewCatName] = useState('');
    const [newSubCatName, setNewSubCatName] = useState('');
    const [newLocName, setNewLocName] = useState('');
    
    const [catSearch, setCatSearch] = useState('');
    const [subCatSearch, setSubCatSearch] = useState('');
    
    const [catSortDir, setCatSortDir] = useState('asc');
    const [subCatSortDir, setSubCatSortDir] = useState('asc');

    const [pendingProducts, setPendingProducts] = useState([]);
    
    // UPDATED: InputTax and OutputTax initial values changed to match Purchases form (empty strings instead of '0%')
    const initialForm = {
        PID: 0, Name: '', Barcode: '', Supplier: '', UnitOfMeasure: 'pcs', 
        Quantity: '', CostPrice: '', InputTax: '', 
        RetailPrice: '', OutputTax: '', Discount: '', MfgDate: '', 
        ExpDate: '', Location: '', Status: 'Active'
    };
    const [itemForm, setItemForm] = useState(initialForm);

    useEffect(() => {
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        try {
            const [catRes, locRes] = await Promise.all([getCategories(), getLocations()]);
            setCategories(catRes.data || []);
            setLocations(locRes.data || []);

            if (isEditing) {
                // UPDATED: No longer appending '%' to tax fields
                setItemForm({
                    ...editItem,
                    Supplier: editItem.Supplier || '',
                    InputTax: editItem.InputTax ?? '',
                    OutputTax: editItem.OutputTax ?? '',
                    Discount: editItem.Discount ? editItem.Discount : '',
                    MfgDate: editItem.MfgDate ? editItem.MfgDate.split('T')[0] : '',
                    ExpDate: editItem.ExpDate ? editItem.ExpDate.split('T')[0] : '',
                    Location: editItem.Location || '' 
                });
                
                const cat = (catRes.data || []).find(c => c.Name === editItem.Category);
                if (cat) {
                    setSelectedCat(cat);
                    const subRes = await getSubCategories(cat.CID);
                    setSubCategories(subRes.data || []);
                    const sub = (subRes.data || []).find(s => s.Name === editItem.SubCategory);
                    if (sub) setSelectedSubCat(sub);
                }
            }
        } catch (error) {
            console.error("Failed to load initial data", error);
        }
    };

    const handleCategorySelect = async (cat) => {
        setSelectedCat(cat);
        const subRes = await getSubCategories(cat.CID);
        setSubCategories(subRes.data || []);
        setSelectedSubCat(null);
        setSubCatSearch(''); 
    };

    const handleAddCat = async () => {
        if (!newCatName.trim()) return;
        try {
            const res = await addCategory({ Name: newCatName });
            setCategories([...categories, res.data]);
            setNewCatName('');
            setCatSearch(''); 
            handleCategorySelect(res.data);
        } catch (error) { alert("Category exists."); }
    };

    const handleDeleteCat = async (id, e) => {
        e.stopPropagation();
        if(!window.confirm("Delete this category?")) return;
        try {
            await deleteCategory(id);
            setCategories(categories.filter(c => c.CID !== id));
            if(selectedCat?.CID === id) { setSelectedCat(null); setSelectedSubCat(null); setSubCategories([]); }
        } catch (error) { alert("Cannot delete. It contains products or sub-categories."); }
    };

    const handleAddSubCat = async () => {
        if (!newSubCatName.trim() || !selectedCat) return;
        try {
            const res = await addSubCategory({ CID: selectedCat.CID, Name: newSubCatName });
            setSubCategories([...subCategories, res.data]);
            setNewSubCatName('');
            setSubCatSearch(''); 
            setSelectedSubCat(res.data);
        } catch (error) { alert("Sub-category exists."); }
    };

    const handleDeleteSubCat = async (id, e) => {
        e.stopPropagation();
        if(!window.confirm("Delete this sub-category?")) return;
        try {
            await deleteSubCategory(id);
            setSubCategories(subCategories.filter(sc => sc.SubID !== id));
            if(selectedSubCat?.SubID === id) setSelectedSubCat(null);
        } catch (error) { alert("Cannot delete. Products are using it."); }
    };

    const handleAddLoc = async (e) => {
        e.preventDefault();
        if (!newLocName.trim()) return;
        try {
            const res = await addLocation({ Name: newLocName });
            setLocations([...locations, res.data]);
            setItemForm({ ...itemForm, Location: res.data.Name });
            setNewLocName('');
        } catch (error) { alert("Location exists."); }
    };

    const downloadDemo = (type) => {
        let data = [];
        let filename = "";
        
        if (type === 'Category') {
            data = [{ CategoryName: 'Groceries' }, { CategoryName: 'Electronics' }];
            filename = "Demo_Categories.xlsx";
        } else if (type === 'SubCategory') {
            data = [
                { ParentCategoryName: 'Groceries', SubCategoryName: 'Beverages' },
                { ParentCategoryName: 'Electronics', SubCategoryName: 'Mobile Accessories' }
            ];
            filename = "Demo_SubCategories.xlsx";
        } else if (type === 'Products') {
            data = [
                {
                    Name: "Wireless Mouse", Barcode: "123456789", Supplier: "TechCorp", Quantity: 50, UoM: "pcs",
                    CostPrice: 250.00, InputTax: 18, RetailPrice: 400.00, OutputTax: 18, Discount: 0.00,
                    Location: "Aisle 4", MfgDate: "2023-01-01", ExpDate: "2025-01-01"
                }
            ];
            filename = "Demo_Products.xlsx";
        }

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
        XLSX.writeFile(wb, filename);
    };

    const processExcel = (e, type) => {
        const file = e.target.files[0];
        if (!file) return;

        let confirmMsg = "";
        if (type === 'Products') {
            confirmMsg = "Does your Excel match the Demo layout?\n\n🚨 MANDATORY COLUMNS: Name, CostPrice, RetailPrice\n⚪ OPTIONAL COLUMNS: Barcode, Supplier, Quantity, UoM, InputTax, OutputTax, Discount, Location, MfgDate, ExpDate";
        } else if (type === 'Category') {
            confirmMsg = "Import Categories?\n\n🚨 MANDATORY COLUMN: CategoryName";
        } else if (type === 'SubCategory') {
            confirmMsg = "Import Sub-Categories?\n\n🚨 MANDATORY COLUMNS: ParentCategoryName, SubCategoryName";
        }
            
        if (!window.confirm(confirmMsg)) {
            e.target.value = null; return;
        }

        const reader = new FileReader();
        reader.onload = async (evt) => {
            const workbook = XLSX.read(evt.target.result, { type: 'binary', cellDates: true });
            const sheetName = workbook.SheetNames[0];
            const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { raw: false, dateNF: 'yyyy-MM-dd' });
            
            if(data.length === 0) return alert("The Excel file is empty or headers do not match.");

            const getSafeISODate = (val) => {
                if (!val) return null;
                const d = new Date(val);
                return isNaN(d.getTime()) ? null : d.toISOString();
            };

            try {
                if (type === 'Category') {
                    const mapped = data.map(r => ({ Name: r.CategoryName })).filter(c => c.Name);
                    if(mapped.length === 0) return alert("Could not find 'CategoryName' column.");
                    await addBulkCategories(mapped);
                    await fetchInitialData(); 
                    alert("Categories Imported Successfully!");
                } else if (type === 'SubCategory') {
                    let mapped = [];
                    for (let row of data) {
                        if (!row.ParentCategoryName || !row.SubCategoryName) continue;
                        const parent = categories.find(c => c.Name.toLowerCase() === (row.ParentCategoryName || '').toLowerCase());
                        if (parent) mapped.push({ CID: parent.CID, Name: row.SubCategoryName });
                    }
                    if(mapped.length === 0) return alert("No valid Parent Categories found.");
                    await addBulkSubCategories(mapped);
                    if (selectedCat) handleCategorySelect(selectedCat); 
                    alert(`Imported ${mapped.length} Sub-Categories.`);
                } else if (type === 'Products') {
                    const mappedData = data.map(row => ({
                        Category: selectedCat.Name,
                        SubCategory: selectedSubCat.Name,
                        Name: row.Name || "Unnamed Item",
                        Barcode: row.Barcode?.toString() || "",
                        Supplier: row.Supplier?.toString() || "",
                        UnitOfMeasure: row.UoM || "pcs",
                        Quantity: parseInt(row.Quantity) || 0,
                        CostPrice: parseFloat(row.CostPrice) || 0,
                        InputTax: parseFloat(row.InputTax) || 0,
                        RetailPrice: parseFloat(row.RetailPrice) || 0,
                        OutputTax: parseFloat(row.OutputTax) || 0,
                        Discount: parseFloat(row.Discount) || 0,
                        Location: row.Location || "",
                        MfgDate: getSafeISODate(row.MfgDate), 
                        ExpDate: getSafeISODate(row.ExpDate), 
                        Status: "Active"
                    }));
                    setPendingProducts([...pendingProducts, ...mappedData]);
                }
            } catch (err) { alert("Error importing. Please check console logs."); }
        };
        reader.readAsBinaryString(file);
        e.target.value = null; 
    };

    const formatProductPayload = (item) => ({
        ...item,
        Category: selectedCat?.Name || "Uncategorized",
        SubCategory: selectedSubCat?.Name || "General",
        Supplier: item.Supplier?.trim() ? item.Supplier.trim() : null,
        Quantity: parseInt(item.Quantity) || 0,
        CostPrice: parseFloat(item.CostPrice) || 0,
        RetailPrice: parseFloat(item.RetailPrice) || 0,
        InputTax: parseFloat(item.InputTax) || 0,
        OutputTax: parseFloat(item.OutputTax) || 0,
        Discount: parseFloat(item.Discount) || 0,
        MfgDate: item.MfgDate ? item.MfgDate : null,
        ExpDate: item.ExpDate ? item.ExpDate : null,
        Barcode: item.Barcode?.trim() ? item.Barcode.trim() : null,
        Location: item.Location?.trim() ? item.Location.trim() : null,
    });

    const handleQueueItem = () => {
        if (!itemForm.Name || itemForm.CostPrice === '' || itemForm.RetailPrice === '') {
            return alert("Name, Cost Price, and Retail Price are mandatory fields!");
        }
        
        const payload = formatProductPayload(itemForm);
        setPendingProducts([...pendingProducts, payload]);
        setItemForm({ ...initialForm, Location: itemForm.Location || '', UnitOfMeasure: itemForm.UnitOfMeasure });
    };

    const submitAll = async () => {
        try {
            if (isEditing) {
                if (!selectedCat || !selectedSubCat) return alert("Select Category and Sub-Category");
                if (!itemForm.Name || itemForm.CostPrice === '' || itemForm.RetailPrice === '') return alert("Please fill all mandatory fields (Name, Cost Price, Retail Price).");
                
                const payload = formatProductPayload(itemForm);
                await updateProduct(itemForm.PID, payload);
            } else {
                if (pendingProducts.length === 1) await addProduct(pendingProducts[0]);
                else if (pendingProducts.length > 1) await addBulkProducts(pendingProducts);
            }
            onSuccess();
        } catch (error) { 
            const serverMsg = error.response?.data?.message || JSON.stringify(error.response?.data?.errors) || "Unknown Server Error";
            alert(`Error saving data: ${serverMsg}`); 
        }
    };

    const onEditCatChange = async (e) => {
        const cat = categories.find(c => c.Name === e.target.value);
        setSelectedCat(cat);
        setSelectedSubCat(null);
        if(cat) {
            const subRes = await getSubCategories(cat.CID);
            setSubCategories(subRes.data || []);
        } else { setSubCategories([]); }
    };

    const sortedFilteredCategories = categories
        .filter(c => c.Name.toLowerCase().includes(catSearch.toLowerCase()))
        .sort((a, b) => {
            const valA = a.Name.toLowerCase();
            const valB = b.Name.toLowerCase();
            if (valA < valB) return catSortDir === 'asc' ? -1 : 1;
            if (valA > valB) return catSortDir === 'asc' ? 1 : -1;
            return 0;
        });

    const sortedFilteredSubCategories = subCategories
        .filter(sc => sc.Name.toLowerCase().includes(subCatSearch.toLowerCase()))
        .sort((a, b) => {
            const valA = a.Name.toLowerCase();
            const valB = b.Name.toLowerCase();
            if (valA < valB) return subCatSortDir === 'asc' ? -1 : 1;
            if (valA > valB) return subCatSortDir === 'asc' ? 1 : -1;
            return 0;
        });

    const inputClasses = "w-full px-3 py-2.5 sm:px-4 sm:py-3 mt-1 bg-white border border-violet-100/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-violet-400 transition-all duration-300 hover:shadow-sm text-sm font-bold text-slate-800 shadow-[0_2px_10px_-3px_rgba(124,58,237,0.08)]";
    const labelClasses = "block text-xs sm:text-sm font-bold text-violet-900 ml-1 mb-1";
    const sectionTitleClasses = "text-lg sm:text-xl font-extrabold text-violet-900 flex items-center mb-4 sm:mb-6 border-b border-violet-200/50 pb-2 sm:pb-3";

    return (
        <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 flex flex-col items-center bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-violet-100 via-slate-50 to-fuchsia-200 relative overflow-hidden font-['Inter',sans-serif]">
            
            <div className="absolute top-0 left-0 w-96 h-96 bg-violet-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-96 h-96 bg-fuchsia-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
            
            <div className="w-full max-w-7xl relative z-10">
                <button onClick={onClose} className="group mb-6 flex items-center gap-2 text-black hover:text-violet-700 font-semibold transition-colors duration-300">
                    <div className="bg-white/60 p-2 rounded-lg group-hover:bg-violet-100 transition-colors shadow-sm">
                        <svg className="w-5 h-5 transform group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                    </div>
                    Back to Inventory
                </button>

                <div className="bg-white/80 backdrop-blur-xl rounded-[2.5rem] shadow-2xl w-full flex flex-col overflow-hidden animate-fade-in-up border border-white">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center px-6 sm:px-10 py-6 sm:py-8 border-b border-violet-50 bg-white/50 z-10 shrink-0 gap-4 sm:gap-0">
                        <div>
                            <span className="inline-block mb-3 py-1 px-3 rounded-full bg-gradient-to-r from-violet-100 to-fuchsia-100 text-violet-800 text-[10px] sm:text-xs font-bold tracking-wider border border-violet-200 shadow-sm">
                                {isEditing ? `UPDATING: ${editItem.Name}` : 'STEP-BY-STEP WIZARD'}
                            </span>
                            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-violet-950 flex items-center gap-2 sm:gap-3">
                                <Box className="text-violet-600 w-8 h-8 sm:w-10 sm:h-10" />
                                {isEditing ? 'Edit Inventory Item' : 'New Inventory Registration'}
                            </h2>
                        </div>
                    </div>

                    <div className="p-4 sm:p-6 md:p-10 flex-1">
                        <div className="w-full mx-auto space-y-6 sm:space-y-8">
                            {step === 1 && !isEditing && (
                                <div className="bg-white p-4 sm:p-6 md:p-10 rounded-2xl sm:rounded-[2.5rem] shadow-[0_8px_30px_rgb(124,58,237,0.04)] border border-violet-100/50">
                                    <h3 className={sectionTitleClasses}><PackageSearch size={24} className="text-violet-500 mr-2"/> Step 1: Organizational Hierarchy</h3>
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
                                        <div className="bg-gradient-to-br from-violet-50/80 to-white p-4 sm:p-6 rounded-2xl sm:rounded-[2rem] border border-violet-100 shadow-inner flex flex-col h-[400px] sm:h-[450px] lg:h-[550px]">
                                            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 mb-4 border-b border-violet-100 pb-3">
                                                <h4 className="text-base sm:text-lg font-black text-violet-950 flex flex-wrap items-center gap-2">Main Category <span className="text-[10px] sm:text-xs font-bold text-rose-500 bg-rose-50 px-2 py-0.5 rounded-md">* Mandatory</span></h4>
                                                <div className="flex flex-wrap gap-2">
                                                    <button onClick={()=>downloadDemo('Category')} className="text-[10px] font-bold flex items-center gap-1 text-orange-600 hover:text-orange-700 bg-white border border-orange-200 px-2 sm:px-3 py-1.5 rounded-xl shadow-sm transition-all"><Download size={14}/> Demo</button>
                                                    <label className="text-[10px] font-bold flex items-center gap-1 text-violet-600 hover:text-violet-700 bg-white border border-violet-200 px-2 sm:px-3 py-1.5 rounded-xl cursor-pointer shadow-sm transition-all"><Upload size={14}/> Import <input type="file" accept=".xlsx" onChange={(e)=>processExcel(e, 'Category')} className="hidden"/></label>
                                                </div>
                                            </div>
                                            
                                            <div className="flex gap-2 mb-3">
                                                <div className="relative flex-1">
                                                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-violet-400" />
                                                    <input 
                                                        type="text" 
                                                        placeholder="Search categories..." 
                                                        value={catSearch} 
                                                        onChange={(e) => setCatSearch(e.target.value)} 
                                                        className="w-full pl-9 pr-4 py-2 sm:py-2.5 bg-white/80 border border-violet-100 rounded-xl text-xs sm:text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 font-bold shadow-sm transition-all text-violet-900 placeholder-violet-300" 
                                                    />
                                                </div>
                                                <button 
                                                    onClick={() => setCatSortDir(prev => prev === 'asc' ? 'desc' : 'asc')} 
                                                    className="px-3 bg-white/80 border border-violet-100 rounded-xl text-xs font-black text-violet-600 hover:bg-violet-100 transition-colors shadow-sm flex items-center justify-center shrink-0 w-16"
                                                    title="Toggle Alphabetical Sorting"
                                                >
                                                    {catSortDir === 'asc' ? 'A-Z ↓' : 'Z-A ↑'}
                                                </button>
                                            </div>

                                            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-2 mb-4">
                                                {sortedFilteredCategories.map(c => (
                                                    <div key={c.CID} onClick={() => handleCategorySelect(c)} className={`group flex justify-between items-center p-3 sm:p-4 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold cursor-pointer border transition-all duration-300 ${selectedCat?.CID === c.CID ? 'bg-gradient-to-r from-violet-600 to-violet-700 text-white border-transparent shadow-[0_4px_20px_rgba(124,58,237,0.3)] transform scale-[1.02]' : 'bg-white text-violet-900 border-violet-100 hover:border-violet-300 hover:shadow-md hover:bg-violet-50/50'}`}>
                                                        <span className="flex items-center gap-2 truncate"><Layers size={16} className={`shrink-0 ${selectedCat?.CID === c.CID ? 'text-violet-200' : 'text-violet-400'}`}/> <span className="truncate">{c.Name}</span></span>
                                                        <Trash2 size={16} onClick={(e)=>handleDeleteCat(c.CID, e)} className={`shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity ${selectedCat?.CID === c.CID ? 'text-violet-200 hover:text-white' : 'text-violet-300 hover:text-rose-500'}`} />
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="flex flex-col sm:flex-row gap-2 mt-auto">
                                                <input type="text" placeholder="Add new category..." value={newCatName} onChange={(e)=>setNewCatName(e.target.value)} className="flex-1 px-3 py-2.5 sm:px-4 sm:py-3 border border-violet-100 rounded-xl text-xs sm:text-sm outline-none focus:border-violet-500 font-bold bg-white shadow-sm" />
                                                <button onClick={handleAddCat} className="bg-violet-800 text-white px-5 py-2.5 sm:py-0 rounded-xl hover:bg-violet-950 transition-all flex justify-center items-center"><Plus size={20}/></button>
                                            </div>
                                        </div>

                                        <div className={`bg-gradient-to-br from-fuchsia-50/80 to-white p-4 sm:p-6 rounded-2xl sm:rounded-[2rem] border border-fuchsia-100 shadow-inner flex flex-col h-[400px] sm:h-[450px] lg:h-[550px] transition-all duration-300 ${!selectedCat ? 'opacity-50 pointer-events-none grayscale-[0.5]' : ''}`}>
                                            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 mb-4 border-b border-fuchsia-100 pb-3">
                                                <h4 className="text-base sm:text-lg font-black text-fuchsia-950 flex flex-wrap items-center gap-2">Sub-Category <span className="text-[10px] sm:text-xs font-bold text-rose-500 bg-rose-50 px-2 py-0.5 rounded-md">* Mandatory</span></h4>
                                                <div className="flex flex-wrap gap-2">
                                                    <button onClick={()=>downloadDemo('SubCategory')} className="text-[10px] font-bold flex items-center gap-1 text-orange-600 hover:text-orange-700 bg-white border border-orange-200 px-2 sm:px-3 py-1.5 rounded-xl shadow-sm transition-all"><Download size={14}/> Demo</button>
                                                    <label className="text-[10px] font-bold flex items-center gap-1 text-fuchsia-600 hover:text-fuchsia-700 bg-white border border-fuchsia-200 px-2 sm:px-3 py-1.5 rounded-xl cursor-pointer shadow-sm transition-all"><Upload size={14}/> Import <input type="file" accept=".xlsx" onChange={(e)=>processExcel(e, 'SubCategory')} className="hidden"/></label>
                                                </div>
                                            </div>

                                            <div className="flex gap-2 mb-3">
                                                <div className="relative flex-1">
                                                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-fuchsia-400" />
                                                    <input 
                                                        type="text" 
                                                        placeholder="Search sub-categories..." 
                                                        value={subCatSearch} 
                                                        onChange={(e) => setSubCatSearch(e.target.value)} 
                                                        className="w-full pl-9 pr-4 py-2 sm:py-2.5 bg-white/80 border border-fuchsia-100 rounded-xl text-xs sm:text-sm outline-none focus:border-fuchsia-500 font-bold shadow-sm transition-all" 
                                                    />
                                                </div>
                                                <button 
                                                    onClick={() => setSubCatSortDir(prev => prev === 'asc' ? 'desc' : 'asc')} 
                                                    className="px-3 bg-white/80 border border-fuchsia-100 rounded-xl text-xs font-black text-fuchsia-600 hover:bg-fuchsia-100 transition-colors shadow-sm flex items-center justify-center shrink-0 w-16"
                                                    title="Toggle Alphabetical Sorting"
                                                >
                                                    {subCatSortDir === 'asc' ? 'A-Z ↓' : 'Z-A ↑'}
                                                </button>
                                            </div>

                                            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-2 mb-4">
                                                {sortedFilteredSubCategories.map(sc => (
                                                    <div key={sc.SubID} onClick={() => setSelectedSubCat(sc)} className={`group flex justify-between items-center p-3 sm:p-4 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold cursor-pointer border transition-all duration-300 ${selectedSubCat?.SubID === sc.SubID ? 'bg-gradient-to-r from-fuchsia-600 to-fuchsia-700 text-white border-transparent shadow-[0_4px_20px_rgba(192,38,211,0.3)] transform scale-[1.02]' : 'bg-white text-fuchsia-900 border-fuchsia-100 hover:border-fuchsia-300 hover:shadow-md hover:bg-fuchsia-50/50'}`}>
                                                        <span className="flex items-center gap-2 truncate"><Tag size={16} className={`shrink-0 ${selectedSubCat?.SubID === sc.SubID ? 'text-fuchsia-200' : 'text-fuchsia-400'}`}/> <span className="truncate">{sc.Name}</span></span>
                                                        <Trash2 size={16} onClick={(e)=>handleDeleteSubCat(sc.SubID, e)} className={`shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity ${selectedSubCat?.SubID === sc.SubID ? 'text-fuchsia-200 hover:text-white' : 'text-fuchsia-300 hover:text-rose-500'}`} />
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="flex flex-col sm:flex-row gap-2 mt-auto">
                                                <input type="text" placeholder="Add new sub-category..." value={newSubCatName} onChange={(e)=>setNewSubCatName(e.target.value)} className="flex-1 px-3 py-2.5 sm:px-4 sm:py-3 border border-fuchsia-100 rounded-xl text-xs sm:text-sm outline-none focus:border-fuchsia-500 font-bold bg-white shadow-sm" />
                                                <button onClick={handleAddSubCat} className="bg-fuchsia-800 text-white px-5 py-2.5 sm:py-0 rounded-xl hover:bg-fuchsia-950 transition-all flex justify-center items-center"><Plus size={20}/></button>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex justify-end pt-6 sm:pt-8 w-full">
                                        <button disabled={!selectedSubCat} onClick={() => setStep(2)} className="w-full sm:w-auto bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white px-6 sm:px-10 py-3 sm:py-4 rounded-xl sm:rounded-2xl text-base sm:text-lg font-black flex justify-center items-center gap-2 sm:gap-3 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_8px_30px_rgb(124,58,237,0.3)] hover:from-violet-700 hover:to-fuchsia-700 transform hover:-translate-y-1 transition-all duration-300">
                                            Proceed to Details <ChevronRight size={24} className="w-5 h-5 sm:w-6 sm:h-6"/>
                                        </button>
                                    </div>
                                </div>
                            )}

                            {step === 2 && (
                                <div className="space-y-6 sm:space-y-8 bg-white p-4 sm:p-6 md:p-10 rounded-2xl sm:rounded-[2.5rem] shadow-[0_8px_30px_rgb(124,58,237,0.04)] border border-violet-100/50">
                                    
                                    {isEditing ? (
                                        <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 bg-violet-50/50 border border-violet-100 p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-inner">
                                            <div className="w-full">
                                                <label className={labelClasses}>Change Category <span className="text-rose-500">*</span></label>
                                                <select value={selectedCat?.Name || ''} onChange={onEditCatChange} className={inputClasses}>
                                                    <option value="">Select...</option>
                                                    {categories.map(c => <option key={c.CID} value={c.Name}>{c.Name}</option>)}
                                                </select>
                                            </div>
                                            <div className="w-full">
                                                <label className={labelClasses}>Change Sub-Category <span className="text-rose-500">*</span></label>
                                                <select value={selectedSubCat?.Name || ''} onChange={(e)=>setSelectedSubCat(subCategories.find(s=>s.Name === e.target.value))} className={inputClasses} disabled={!selectedCat}>
                                                    <option value="">Select...</option>
                                                    {subCategories.map(s => <option key={s.SubID} value={s.Name}>{s.Name}</option>)}
                                                </select>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-violet-50/50 border border-violet-100 p-4 sm:p-5 rounded-2xl shadow-inner gap-3 sm:gap-0">
                                            <span className="flex flex-wrap items-center gap-2 sm:gap-3 font-black text-violet-900 text-sm sm:text-lg">
                                                <CheckCircle size={20} className="text-violet-500 sm:w-6 sm:h-6"/> 
                                                <span className="hidden sm:inline">Hierarchy Locked:</span>
                                                <span className="bg-white text-violet-700 px-3 py-1 sm:px-4 py-1.5 rounded-lg sm:rounded-xl border border-violet-200 shadow-sm text-xs sm:text-sm">{selectedCat?.Name} &gt; {selectedSubCat?.Name}</span>
                                            </span>
                                            <button onClick={()=>setStep(1)} className="text-xs sm:text-sm font-bold text-fuchsia-600 underline hover:text-fuchsia-800 transition-colors">Change Structure</button>
                                        </div>
                                    )}

                                    <div className={`grid grid-cols-1 ${!isEditing ? 'lg:grid-cols-3' : ''} gap-6 md:gap-8`}>
                                        <div className={`${!isEditing ? 'lg:col-span-2' : ''} space-y-6 sm:space-y-8`}>
                                            
                                            <div className="flex items-start sm:items-center gap-2 bg-violet-50 text-violet-800 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-violet-100">
                                                <Info size={18} className="shrink-0 text-violet-500 mt-0.5 sm:mt-0" />
                                                <p className="text-xs sm:text-sm font-bold">Fields marked with <span className="text-rose-500">*</span> are mandatory. All other fields are optional.</p>
                                            </div>

                                            <div className="bg-gradient-to-br from-violet-50/60 to-transparent p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-violet-100 shadow-sm">
                                                <h5 className={sectionTitleClasses}><Tag size={18} className="mr-2 text-violet-600 sm:w-5 sm:h-5"/> Item Identification</h5>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                                                    <div className="sm:col-span-2">
                                                        <label className={labelClasses}>Product Name <span className="text-rose-500">*</span></label>
                                                        <input type="text" value={itemForm.Name || ''} onChange={e=>setItemForm({...itemForm, Name: e.target.value})} className={inputClasses} placeholder="Enter full product name" />
                                                    </div>
                                                    
                                                    <div>
                                                        <label className={labelClasses}>Supplier <span className="text-violet-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                                        <div className="relative mt-1">
                                                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                                <Building2 className="text-violet-400" size={16}/>
                                                            </div>
                                                            <input 
                                                                type="text" 
                                                                value={itemForm.Supplier || ''} 
                                                                onChange={e=>setItemForm({...itemForm, Supplier: e.target.value})} 
                                                                className={`${inputClasses} pl-9 mt-0`} 
                                                                placeholder="Supplier/Vendor Name" 
                                                            />
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label className={labelClasses}>Barcode <span className="text-violet-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                                        <input type="text" value={itemForm.Barcode || ''} onChange={e=>setItemForm({...itemForm, Barcode: e.target.value})} className={`${inputClasses} font-mono`} placeholder="Scan or type" />
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                                        <div>
                                                            <label className={labelClasses}>Quantity <span className="text-violet-400 font-normal text-[10px] sm:text-xs">(Opt.)</span></label>
                                                            <input type="number" value={itemForm.Quantity} onChange={e=>setItemForm({...itemForm, Quantity: e.target.value})} className={inputClasses} placeholder="0" />
                                                        </div>
                                                        <div>
                                                            <label className={labelClasses}>UoM</label>
                                                            <select value={itemForm.UnitOfMeasure || 'pcs'} onChange={e=>setItemForm({...itemForm, UnitOfMeasure: e.target.value})} className={inputClasses}>
                                                                <option value="pcs">Pieces</option><option value="kg">KG</option><option value="ltr">Liters</option><option value="box">Box</option>
                                                            </select>
                                                        </div>
                                                    </div>
                                                    <div className="sm:col-span-2">
                                                        <label className={labelClasses}>Storage Location <span className="text-violet-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                                        <div className="flex flex-col lg:flex-row gap-3">
                                                            <select value={itemForm.Location || ''} onChange={e=>setItemForm({...itemForm, Location: e.target.value})} className={`${inputClasses} mt-0 w-full lg:flex-1`}>
                                                                <option value="">Select Rack / Aisle</option>
                                                                {locations.map(l => <option key={l.LocID} value={l.Name}>{l.Name}</option>)}
                                                            </select>
                                                            <div className="flex gap-2 w-full lg:w-1/3">
                                                                <input type="text" placeholder="New Loc" value={newLocName} onChange={e=>setNewLocName(e.target.value)} className="w-full px-3 py-2.5 sm:px-4 sm:py-3 bg-white border border-violet-100 rounded-xl outline-none focus:border-violet-500 text-xs sm:text-sm font-bold shadow-sm" />
                                                                <button onClick={handleAddLoc} className="bg-violet-800 text-white px-3 sm:px-4 rounded-xl hover:bg-violet-950 transition-colors shadow-sm shrink-0"><Plus size={18}/></button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="bg-gradient-to-br from-fuchsia-50/50 to-transparent p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-fuchsia-100 shadow-sm">
                                                <h5 className={sectionTitleClasses.replace('text-violet-900', 'text-fuchsia-900').replace('border-violet-200/50', 'border-fuchsia-200/50')}><Receipt size={18} className="mr-2 text-fuchsia-600 sm:w-5 sm:h-5"/> Pricing & Taxes</h5>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                                                    <div>
                                                        <label className={labelClasses.replace('text-violet-900', 'text-fuchsia-900')}>Cost Price <span className="text-rose-500">*</span></label>
                                                        <div className="relative mt-1">
                                                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 sm:pl-4 text-fuchsia-600 font-bold text-sm">Rs.</span>
                                                            <input type="number" value={itemForm.CostPrice} onChange={e=>setItemForm({...itemForm, CostPrice: e.target.value})} className={`${inputClasses} pl-10 sm:pl-12 mt-0 border-fuchsia-200 focus:ring-fuchsia-500 focus:border-fuchsia-500`} placeholder="0.00" />
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <label className={labelClasses.replace('text-violet-900', 'text-fuchsia-900')}>Retail Price <span className="text-rose-500">*</span></label>
                                                        <div className="relative mt-1">
                                                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 sm:pl-4 text-fuchsia-600 font-bold text-sm">Rs.</span>
                                                            <input type="number" value={itemForm.RetailPrice} onChange={e=>setItemForm({...itemForm, RetailPrice: e.target.value})} className={`${inputClasses} pl-10 sm:pl-12 mt-0 bg-white border-fuchsia-300 ring-fuchsia-100 shadow-inner focus:ring-fuchsia-500 focus:border-fuchsia-500`} placeholder="0.00" />
                                                        </div>
                                                    </div>
                                                    
                                                    {/* UPDATED INPUT TAX FIELD */}
                                                    <div>
                                                        <label className={labelClasses.replace('text-violet-900', 'text-fuchsia-900')}>Input Tax (%) <span className="text-fuchsia-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                                        <input 
                                                            type="number" 
                                                            step="0.01" 
                                                            value={itemForm.InputTax} 
                                                            onChange={e=>setItemForm({...itemForm, InputTax: e.target.value})} 
                                                            className={`${inputClasses} border-fuchsia-200 focus:ring-fuchsia-500 focus:border-fuchsia-500`} 
                                                            placeholder="e.g. 18" 
                                                        />
                                                    </div>
                                                    
                                                    {/* UPDATED OUTPUT TAX FIELD */}
                                                    <div>
                                                        <label className={labelClasses.replace('text-violet-900', 'text-fuchsia-900')}>Output Tax (%) <span className="text-fuchsia-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                                        <input 
                                                            type="number" 
                                                            step="0.01" 
                                                            value={itemForm.OutputTax} 
                                                            onChange={e=>setItemForm({...itemForm, OutputTax: e.target.value})} 
                                                            className={`${inputClasses} border-fuchsia-200 focus:ring-fuchsia-500 focus:border-fuchsia-500`} 
                                                            placeholder="e.g. 18" 
                                                        />
                                                    </div>
                                                    
                                                    <div>
                                                        <label className={labelClasses.replace('text-violet-900', 'text-fuchsia-900')}>Discount <span className="text-fuchsia-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                                        <div className="relative mt-1">
                                                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 sm:pl-4 text-fuchsia-600 font-bold text-sm">Rs.</span>
                                                            <input type="number" value={itemForm.Discount} onChange={e=>setItemForm({...itemForm, Discount: e.target.value})} className={`${inputClasses} pl-10 sm:pl-12 mt-0 border-fuchsia-200 focus:ring-fuchsia-500 focus:border-fuchsia-500`} placeholder="0.00" />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="bg-gradient-to-br from-violet-50/40 to-transparent p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-[2rem] border border-violet-100 shadow-sm">
                                                <h5 className={sectionTitleClasses}>Tracking Dates</h5>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                                                    <div>
                                                        <label className={labelClasses}>Mfg Date <span className="text-violet-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                                        <input type="date" value={itemForm.MfgDate || ''} onChange={e=>setItemForm({...itemForm, MfgDate: e.target.value})} className={inputClasses} />
                                                    </div>
                                                    <div>
                                                        <label className={labelClasses}>Exp Date <span className="text-violet-400 font-normal text-[10px] sm:text-xs">(Optional)</span></label>
                                                        <input type="date" value={itemForm.ExpDate || ''} onChange={e=>setItemForm({...itemForm, ExpDate: e.target.value})} className={inputClasses} />
                                                    </div>
                                                </div>
                                            </div>

                                            {!isEditing && (
                                                <button onClick={handleQueueItem} className="w-full py-3 sm:py-4 bg-white border-2 border-dashed border-violet-400 text-violet-700 rounded-xl sm:rounded-2xl text-base sm:text-lg font-black flex justify-center items-center gap-2 hover:bg-violet-50 hover:border-violet-500 transition-all duration-300 mt-6 shadow-sm hover:shadow-md transform hover:-translate-y-1">
                                                    <Plus size={20} className="sm:w-6 sm:h-6" strokeWidth={3}/> Add to Batch Queue
                                                </button>
                                            )}
                                        </div>

                                        {!isEditing && (
                                            <div className="space-y-6">
                                                <div className="bg-gradient-to-br from-slate-900 to-violet-950 rounded-2xl sm:rounded-[2rem] p-5 sm:p-6 text-center shadow-[0_10px_40px_rgba(124,58,237,0.2)] text-white relative overflow-hidden">
                                                    <div className="absolute top-0 right-0 w-32 h-32 bg-fuchsia-500 rounded-full mix-blend-screen filter blur-3xl opacity-20 pointer-events-none"></div>
                                                    <div className="absolute bottom-0 left-0 w-32 h-32 bg-violet-500 rounded-full mix-blend-screen filter blur-3xl opacity-20 pointer-events-none"></div>
                                                    
                                                    <h4 className="text-base sm:text-lg font-black mb-1 flex justify-center items-center gap-2 relative z-10"><Upload size={18} className="text-fuchsia-400 sm:w-5 sm:h-5"/> Bulk Excel</h4>
                                                    
                                                    <div className="bg-white/5 backdrop-blur-md p-3 sm:p-4 rounded-xl border border-white/10 text-left mb-4 sm:mb-5 shadow-inner relative z-10">
                                                        <p className="text-[10px] sm:text-[11px] font-black text-rose-400 uppercase tracking-wider mb-1.5 border-b border-white/10 pb-1">🚨 Mandatory Columns</p>
                                                        <p className="text-[11px] sm:text-xs text-white font-bold mb-3">Name, CostPrice, RetailPrice</p>
                                                        
                                                        <p className="text-[10px] sm:text-[11px] font-black text-violet-300 uppercase tracking-wider mb-1.5 border-b border-white/10 pb-1">⚪ Optional Columns</p>
                                                        <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                                                            Barcode, Supplier, Quantity, Location, Dates, Taxes, <span className="text-fuchsia-300 font-bold">Discount</span>. <br/><br/>
                                                            <span className="text-fuchsia-300 font-bold">Taxes:</span> Leave empty for 0%, or type just the number (e.g. 18).
                                                        </p>
                                                    </div>

                                                    <div className="flex flex-col gap-2 sm:gap-3 relative z-10">
                                                        <button onClick={()=>downloadDemo('Products')} className="w-full bg-white/10 hover:bg-white/20 text-white px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-black transition-all flex justify-center items-center gap-2 border border-white/20"><Download size={16}/> Demo Template</button>
                                                        <label className="w-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-black cursor-pointer hover:from-violet-500 hover:to-fuchsia-500 shadow-md transition-all flex justify-center items-center gap-2 border border-white/10">
                                                            <Upload size={16}/> Import File
                                                            <input type="file" accept=".xlsx, .xls" onChange={(e)=>processExcel(e, 'Products')} className="hidden" />
                                                        </label>
                                                    </div>
                                                </div>

                                                <div className="bg-gradient-to-br from-violet-50/50 to-white border border-violet-100 rounded-2xl sm:rounded-[2rem] p-4 sm:p-6 h-[300px] sm:h-[450px] flex flex-col shadow-inner">
                                                    <h4 className="text-sm sm:text-base font-black text-violet-950 mb-3 sm:mb-4 border-b border-violet-100 pb-2 sm:pb-3 flex items-center justify-between uppercase tracking-wide">
                                                        <span>Queue Ready</span> 
                                                        <span className="bg-violet-100 text-violet-800 border border-violet-200 px-2 sm:px-3 py-0.5 sm:py-1 rounded-md sm:rounded-lg text-xs sm:text-sm shadow-sm">{pendingProducts.length}</span>
                                                    </h4>
                                                    <div className="flex-1 overflow-y-auto space-y-2 sm:space-y-3 custom-scrollbar pr-1 sm:pr-2">
                                                        {pendingProducts.map((p, idx) => (
                                                            <div key={idx} className="bg-white p-2.5 sm:p-3 rounded-xl border border-violet-100 flex justify-between items-center text-xs sm:text-sm shadow-sm transition-all hover:border-fuchsia-300 hover:shadow-md">
                                                                <span className="font-bold text-violet-900 truncate pr-2">{p.Name}</span>
                                                                <span className="text-fuchsia-700 font-black bg-fuchsia-50 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded border border-fuchsia-100 whitespace-nowrap">{p.Quantity} <span className="text-[9px] sm:text-[10px]">{p.UnitOfMeasure}</span></span>
                                                            </div>
                                                        ))}
                                                        {pendingProducts.length === 0 && (
                                                            <div className="flex flex-col items-center justify-center h-full text-violet-300 space-y-2 sm:space-y-3">
                                                                <Box size={32} className="sm:w-10 sm:h-10 opacity-50"/>
                                                                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-center">Queue Empty</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="px-6 sm:px-10 py-6 sm:py-8 border-t border-violet-50 bg-white/50 flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-4 shrink-0 z-10 w-full">
                        <button type="button" onClick={onClose} className="w-full sm:w-auto px-6 sm:px-8 py-3.5 bg-white border-2 border-violet-100 text-violet-700 font-bold rounded-xl hover:bg-violet-50 focus:outline-none focus:ring-4 focus:ring-violet-100 transition-all text-sm sm:text-base shadow-sm">
                            Cancel
                        </button>
                        {step === 2 && (pendingProducts.length > 0 || isEditing) && (
                            <button onClick={submitAll} className="w-full sm:w-auto flex justify-center items-center gap-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white px-6 sm:px-10 py-3.5 rounded-xl font-black shadow-[0_8px_30px_rgb(124,58,237,0.3)] transition-all transform hover:-translate-y-1 text-sm sm:text-base">
                                <Save size={18} className="sm:w-5 sm:h-5" /> {isEditing ? 'Save Changes' : `Upload ${pendingProducts.length} Items`}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
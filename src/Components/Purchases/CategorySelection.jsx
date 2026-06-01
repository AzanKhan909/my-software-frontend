// src/Components/Purchases/CategorySelection.jsx
import React, { useState } from 'react';
import { 
    Plus, Trash2, Download, Upload, PackageSearch, Layers, Tag, 
    ChevronRight, ArrowDownAZ, ArrowUpZA 
} from 'lucide-react';
import * as XLSX from 'xlsx'; 
import { 
    addCategory, deleteCategory, addBulkCategories, 
    addSubCategory, deleteSubCategory, addBulkSubCategories 
} from '../../services/InventoryService';

const CategorySelection = ({ 
    categories, 
    subCategories, 
    selectedCat, 
    selectedSubCat, 
    isEditing,
    onCategorySelect, 
    onSubCategorySelect, 
    onCategoriesUpdate,
    onSubCategoriesUpdate,
    onBack, 
    onNext 
}) => {
    const [newCatName, setNewCatName] = useState('');
    const [newSubCatName, setNewSubCatName] = useState('');
    const [catSearch, setCatSearch] = useState('');
    const [subCatSearch, setSubCatSearch] = useState('');
    const [catSortOrder, setCatSortOrder] = useState('asc');
    const [subCatSortOrder, setSubCatSortOrder] = useState('asc');

    const inputClasses = "w-full px-3 py-2.5 bg-white border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 transition-all duration-300 shadow-sm text-sm font-bold text-slate-800";
    const sectionTitleClasses = "text-lg sm:text-xl font-extrabold text-orange-900 flex items-center mb-6 border-b border-orange-200/50 pb-3";

    const downloadDemo = (type) => {
        let data = [];
        let filename = "";
        
        if (type === 'Category') {
            data = [{ CategoryName: 'Hardware' }, { CategoryName: 'Plumbing' }];
            filename = "Demo_Categories.xlsx";
        } else if (type === 'SubCategory') {
            data = [
                { ParentCategoryName: 'Hardware', SubCategoryName: 'Tools' },
                { ParentCategoryName: 'Plumbing', SubCategoryName: 'Pipes' }
            ];
            filename = "Demo_SubCategories.xlsx";
        }

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
        XLSX.writeFile(wb, filename);
    };

    const processExcel = (e, type) => {
        const file = e.target.files[0];
        if (!file) return;

        let confirmMsg = type === 'Category' 
            ? "Import Categories?\n\n🚨 MANDATORY COLUMN: CategoryName" 
            : "Import Sub-Categories?\n\n🚨 MANDATORY COLUMNS: ParentCategoryName, SubCategoryName";
            
        if (!window.confirm(confirmMsg)) {
            e.target.value = null;
            return;
        }

        const reader = new FileReader();
        reader.onload = async (evt) => {
            const workbook = XLSX.read(evt.target.result, { type: 'binary', cellDates: true });
            const sheetName = workbook.SheetNames[0];
            const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { raw: false, dateNF: 'yyyy-MM-dd' });
            
            if(data.length === 0) return alert("The Excel file is empty or headers do not match.");

            try {
                if (type === 'Category') {
                    const mapped = data.map(r => ({ Name: r.CategoryName })).filter(c => c.Name);
                    if(mapped.length === 0) return alert("Could not find 'CategoryName' column. Please check the Demo file.");
                    
                    await addBulkCategories(mapped);
                    const { getCategories } = await import('../../services/InventoryService');
                    const catRes = await getCategories();
                    onCategoriesUpdate(catRes.data || []);
                    alert("Categories Imported Successfully!");
                
                } else if (type === 'SubCategory') {
                    let mapped = [];
                    for (let row of data) {
                        if (!row.ParentCategoryName || !row.SubCategoryName) continue;
                        const parent = categories.find(c => c.Name.toLowerCase() === (row.ParentCategoryName || '').toLowerCase());
                        if (parent) {
                            mapped.push({ CID: parent.CID, Name: row.SubCategoryName });
                        }
                    }
                    if(mapped.length === 0) return alert("No valid Parent Categories found. Ensure parents match exactly.");
                    
                    await addBulkSubCategories(mapped);
                    if (selectedCat) onCategorySelect(selectedCat); 
                    alert(`Imported ${mapped.length} Sub-Categories.`);
                }
            } catch (err) { 
                console.error("Format Error:", err);
                alert("Error importing. Please check console logs."); 
            }
        };
        reader.readAsBinaryString(file);
        e.target.value = null; 
    };

    const handleAddCat = async () => {
        if (!newCatName.trim()) return;
        try {
            const res = await addCategory({ Name: newCatName });
            onCategoriesUpdate([...categories, res.data]);
            setNewCatName('');
            setCatSearch(''); 
            onCategorySelect(res.data);
        } catch (error) { alert("Category exists or error occurred."); }
    };

    const handleDeleteCat = async (id, e) => {
        e.stopPropagation();
        if(!window.confirm("Delete this category?")) return;
        try {
            await deleteCategory(id);
            onCategoriesUpdate(categories.filter(c => c.CID !== id));
            if(selectedCat?.CID === id) { 
                onCategorySelect(null); 
                onSubCategorySelect(null); 
            }
        } catch (error) { alert("Cannot delete. It contains products or sub-categories."); }
    };

    const handleAddSubCat = async () => {
        if (!newSubCatName.trim() || !selectedCat) return;
        try {
            const res = await addSubCategory({ CID: selectedCat.CID, Name: newSubCatName });
            onSubCategoriesUpdate([...subCategories, res.data]);
            setNewSubCatName('');
            setSubCatSearch(''); 
            onSubCategorySelect(res.data);
        } catch (error) { alert("Sub-category exists or error occurred."); }
    };

    const handleDeleteSubCat = async (id, e) => {
        e.stopPropagation();
        if(!window.confirm("Delete this sub-category?")) return;
        try {
            await deleteSubCategory(id);
            onSubCategoriesUpdate(subCategories.filter(sc => sc.SubID !== id));
            if(selectedSubCat?.SubID === id) onSubCategorySelect(null);
        } catch (error) { alert("Cannot delete. Products are using it."); }
    };

    const filteredCategories = categories
        .filter(c => c.Name.toLowerCase().includes(catSearch.toLowerCase()))
        .sort((a, b) => catSortOrder === 'asc' ? a.Name.localeCompare(b.Name) : b.Name.localeCompare(a.Name));
        
    const filteredSubCategories = subCategories
        .filter(sc => sc.Name.toLowerCase().includes(subCatSearch.toLowerCase()))
        .sort((a, b) => subCatSortOrder === 'asc' ? a.Name.localeCompare(b.Name) : b.Name.localeCompare(a.Name));

    return (
        <div className="bg-white p-4 sm:p-6 md:p-8 rounded-2xl shadow-sm border border-orange-100">
            <h3 className={sectionTitleClasses}>
                <PackageSearch size={24} className="text-orange-500 mr-2"/> Step 2: Select Item Category
            </h3>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Main Category Panel */}
                <div className="bg-orange-50/50 p-4 sm:p-5 rounded-2xl border border-orange-100 flex flex-col min-h-[400px] max-h-[60vh]">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                        <h4 className="font-bold text-orange-950 flex items-center gap-2">
                            Main Category <span className="text-[10px] text-rose-500 bg-rose-50 px-2 py-0.5 rounded-md">* Mandatory</span>
                        </h4>
                        <div className="flex gap-2 w-full sm:w-auto">
                            <button onClick={()=>downloadDemo('Category')} className="flex-1 sm:flex-none text-xs font-semibold flex items-center justify-center gap-1 text-slate-600 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-slate-50 transition-colors"><Download size={14}/> Demo</button>
                            <label className="flex-1 sm:flex-none text-xs font-semibold flex items-center justify-center gap-1 text-orange-600 bg-white border border-orange-200 px-3 py-1.5 rounded-lg cursor-pointer shadow-sm hover:bg-orange-50 transition-colors"><Upload size={14}/> Import <input type="file" accept=".xlsx" onChange={(e)=>processExcel(e, 'Category')} className="hidden"/></label>
                        </div>
                    </div>

                    <div className="flex gap-2 mb-3">
                        <input type="text" placeholder="Search categories..." value={catSearch} onChange={(e) => setCatSearch(e.target.value)} className={inputClasses} />
                        <button type="button" onClick={() => setCatSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')} className="p-2.5 bg-white border border-orange-200 rounded-xl hover:bg-orange-50 text-orange-600 transition-all shadow-sm">
                            {catSortOrder === 'asc' ? <ArrowDownAZ size={20}/> : <ArrowUpZA size={20}/>}
                        </button>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto pr-1 space-y-2 mb-4">
                        {filteredCategories.map(c => (
                            <div key={c.CID} onClick={() => onCategorySelect(c)} className={`group flex justify-between items-center p-3 sm:p-4 rounded-xl text-sm font-semibold cursor-pointer border transition-all duration-200 ${selectedCat?.CID === c.CID ? 'bg-orange-500 text-white border-transparent shadow-md' : 'bg-white text-slate-700 border-orange-100 hover:border-orange-300 hover:shadow-sm'}`}>
                                <span className="flex items-center gap-2 truncate"><Layers size={16}/> {c.Name}</span>
                                <Trash2 size={16} onClick={(e)=>handleDeleteCat(c.CID, e)} className="shrink-0 opacity-0 group-hover:opacity-100 hover:text-rose-200 transition-opacity" />
                            </div>
                        ))}
                    </div>
                    
                    <div className="flex gap-2 mt-auto pt-2 border-t border-orange-100">
                        <input type="text" placeholder="Add new category..." value={newCatName} onChange={(e)=>setNewCatName(e.target.value)} className={inputClasses} />
                        <button onClick={handleAddCat} className="bg-orange-600 text-white px-4 rounded-xl hover:bg-orange-700 transition-all flex items-center justify-center min-w-[3rem]"><Plus size={20}/></button>
                    </div>
                </div>

                {/* Sub-Category Panel */}
                <div className={`bg-amber-50/50 p-4 sm:p-5 rounded-2xl border border-amber-100 flex flex-col min-h-[400px] max-h-[60vh] transition-all duration-300 ${!selectedCat ? 'opacity-50 pointer-events-none' : ''}`}>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                        <h4 className="font-bold text-amber-950 flex items-center gap-2">
                            Sub-Category <span className="text-[10px] text-rose-500 bg-rose-50 px-2 py-0.5 rounded-md">* Mandatory</span>
                        </h4>
                        <div className="flex gap-2 w-full sm:w-auto">
                            <button onClick={()=>downloadDemo('SubCategory')} className="flex-1 sm:flex-none text-xs font-semibold flex items-center justify-center gap-1 text-slate-600 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-slate-50 transition-colors"><Download size={14}/> Demo</button>
                            <label className="flex-1 sm:flex-none text-xs font-semibold flex items-center justify-center gap-1 text-amber-600 bg-white border border-amber-200 px-3 py-1.5 rounded-lg cursor-pointer shadow-sm hover:bg-amber-50 transition-colors"><Upload size={14}/> Import <input type="file" accept=".xlsx" onChange={(e)=>processExcel(e, 'SubCategory')} className="hidden"/></label>
                        </div>
                    </div>

                    <div className="flex gap-2 mb-3">
                        <input type="text" placeholder="Search sub-categories..." value={subCatSearch} onChange={(e) => setSubCatSearch(e.target.value)} className={inputClasses} />
                        <button type="button" onClick={() => setSubCatSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')} className="p-2.5 bg-white border border-amber-200 rounded-xl hover:bg-amber-50 text-amber-600 transition-all shadow-sm">
                            {subCatSortOrder === 'asc' ? <ArrowDownAZ size={20}/> : <ArrowUpZA size={20}/>}
                        </button>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto pr-1 space-y-2 mb-4">
                        {filteredSubCategories.map(sc => (
                            <div key={sc.SubID} onClick={() => onSubCategorySelect(sc)} className={`group flex justify-between items-center p-3 sm:p-4 rounded-xl text-sm font-semibold cursor-pointer border transition-all duration-200 ${selectedSubCat?.SubID === sc.SubID ? 'bg-amber-500 text-white border-transparent shadow-md' : 'bg-white text-slate-700 border-amber-100 hover:border-amber-300 hover:shadow-sm'}`}>
                                <span className="flex items-center gap-2 truncate"><Tag size={16}/> {sc.Name}</span>
                                <Trash2 size={16} onClick={(e)=>handleDeleteSubCat(sc.SubID, e)} className="shrink-0 opacity-0 group-hover:opacity-100 hover:text-rose-200 transition-opacity" />
                            </div>
                        ))}
                    </div>
                    
                    <div className="flex gap-2 mt-auto pt-2 border-t border-amber-100">
                        <input type="text" placeholder="Add new sub-category..." value={newSubCatName} onChange={(e)=>setNewSubCatName(e.target.value)} className={inputClasses} />
                        <button onClick={handleAddSubCat} className="bg-amber-500 text-white px-4 rounded-xl hover:bg-amber-600 transition-all flex items-center justify-center min-w-[3rem]"><Plus size={20}/></button>
                    </div>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center mt-8 gap-4 w-full">
                <button onClick={onBack} className="text-orange-600 font-bold hover:underline order-2 sm:order-1">← Back to Supplier</button>
                <button disabled={!selectedSubCat && !isEditing} onClick={onNext} className="w-full sm:w-auto bg-orange-500 text-white px-8 py-3.5 rounded-xl text-base font-bold flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-orange-600 transition-colors order-1 sm:order-2 shadow-sm">
                    Proceed to Item Entry <ChevronRight size={20} />
                </button>
            </div>
        </div>
    );
};

export default CategorySelection;
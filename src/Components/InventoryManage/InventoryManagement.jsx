// src/components/InventoryManagement.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
    Plus, Trash2, Edit, Search, AlertCircle, 
    Clock, MapPin, Download, Upload, Tag,
    Package, DollarSign, FileText, RefreshCw, AlertTriangle, Building2, X,
    Cloud, CheckCircle, ChevronLeft, ChevronRight,
    ChevronUp, ChevronDown, Percent, Settings
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import { 
    getProducts, deleteProduct, 
    addBulkCategories, addBulkSubCategories, addBulkProducts, getCategories 
} from '../../services/InventoryService'; 
import AddInventoryWizard from './AddInventoryWizard'; 

// Create a context for the threshold to pass down to InventoryRow
const LowStockContext = React.createContext(8);

export default function InventoryManagement() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(false);
    
    const [isWizardOpen, setIsWizardOpen] = useState(false);
    const [productToEdit, setProductToEdit] = useState(null);
    const [currentTime, setCurrentTime] = useState(new Date());

    const [searchQuery, setSearchQuery] = useState('');
    const [filterMissingInfo, setFilterMissingInfo] = useState(false);
    const [activeModal, setActiveModal] = useState(null);
    
    const [lowStockThreshold, setLowStockThreshold] = useState(() => {
        // Load from localStorage if available
        const saved = localStorage.getItem('lowStockThreshold');
        return saved ? parseInt(saved) : 8;
    });
    const [showThresholdSettings, setShowThresholdSettings] = useState(false);
    const [tempThreshold, setTempThreshold] = useState(lowStockThreshold);

    useEffect(() => {
        loadInitialData();
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Save threshold to localStorage when it changes
    useEffect(() => {
        localStorage.setItem('lowStockThreshold', lowStockThreshold);
    }, [lowStockThreshold]);

    // Prevent body scroll when modal is open
    useEffect(() => {
        if (activeModal) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [activeModal]);

    const loadInitialData = async () => {
        setLoading(true);
        try {
            const prodRes = await getProducts();
            setProducts(prodRes.data || []);
        } finally { setLoading(false); }
    };

    const handleDeleteProduct = async (id) => {
        if (!window.confirm("Delete this product?")) return;
        try { await deleteProduct(id); loadInitialData(); } 
        catch (error) { alert("Error deleting product"); }
    };

    const downloadMasterDemo = () => {
        const data = [
            {
                Category: "Groceries", SubCategory: "Beverages", 
                Name: "Cold Coffee", Barcode: "001122", Supplier: "Nestle Corp", Quantity: 24, UoM: "pcs",
                CostPrice: 100, InputTax: 0, RetailPrice: 150, OutputTax: 0, Discount: 0,
                Location: "Fridge 1", MfgDate: "2024-01-01", ExpDate: "2025-12-31"
            }
        ];
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "MasterData");
        XLSX.writeFile(wb, "Master_Inventory_Demo.xlsx");
    };

    const handleMasterExcelUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if(!window.confirm("Import Categories, SubCategories, and Products all at once?")) {
            e.target.value = null; return;
        }

        const reader = new FileReader();
        reader.onload = async (evt) => {
            setLoading(true);
            try {
                const workbook = XLSX.read(evt.target.result, { type: 'binary', cellDates: true });
                const data = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { raw: false, dateNF: 'yyyy-MM-dd' });
                
                if (data.length === 0) return alert("Excel file is empty.");

                const getSafeISODate = (val) => {
                    if (!val) return null;
                    const d = new Date(val);
                    return isNaN(d.getTime()) ? null : d.toISOString();
                };

                const uniqueCats = [...new Set(data.map(r => r.Category).filter(Boolean))];
                if (uniqueCats.length > 0) await addBulkCategories(uniqueCats.map(c => ({ Name: c })));

                const dbCats = (await getCategories()).data || [];
                let subMap = [];
                data.forEach(r => {
                    if (r.Category && r.SubCategory) {
                        const pCat = dbCats.find(c => c.Name.toLowerCase() === r.Category.toLowerCase());
                        if (pCat) subMap.push({ CID: pCat.CID, Name: r.SubCategory });
                    }
                });
                
                subMap = subMap.filter((v,i,a)=>a.findIndex(v2=>(v2.CID===v.CID && v2.Name===v.Name))===i);
                if (subMap.length > 0) await addBulkSubCategories(subMap);

                const mappedProducts = data.map(row => ({
                    Category: row.Category || "Uncategorized", 
                    SubCategory: row.SubCategory || "General",
                    Name: row.Name || "Unnamed", 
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
                
                if (mappedProducts.length > 0) await addBulkProducts(mappedProducts);

                alert("Master Import Successful!");
                loadInitialData();
            } catch (err) { 
                alert("Import failed. Check Excel format."); 
            } finally { 
                setLoading(false); 
                e.target.value = null; 
            }
        };
        reader.readAsBinaryString(file);
    };

    const filteredProducts = useMemo(() => {
        let filtered = products.filter(p => 
            p.Name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.Category.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (p.Barcode && p.Barcode.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (p.Supplier && p.Supplier.toLowerCase().includes(searchQuery.toLowerCase()))
        );

        if (filterMissingInfo) {
            filtered = filtered.filter(p => !p.Location || !p.MfgDate || !p.ExpDate);
        }
        return filtered;
    }, [products, searchQuery, filterMissingInfo]);

    const lowStockItems = useMemo(() => 
        products.filter(p => p.Quantity < lowStockThreshold)
    , [products, lowStockThreshold]);
    
    const expiredItems = useMemo(() => 
        products.filter(p => p.ExpDate && new Date(p.ExpDate) < new Date())
    , [products]);
    
    const discountedItems = useMemo(() => 
        products.filter(p => p.Discount && p.Discount > 0)
    , [products]);
    
    const totalInventoryValue = useMemo(() => 
        products.reduce((sum, p) => sum + (p.CostPrice * p.Quantity), 0)
    , [products]);

    const activeModalData = useMemo(() => {
        if (activeModal === 'lowStock') return lowStockItems;
        if (activeModal === 'expired') return expiredItems;
        if (activeModal === 'discounted') return discountedItems;
        return [];
    }, [activeModal, lowStockItems, expiredItems, discountedItems]);

    const handleExportPDF = () => {
        if (filteredProducts.length === 0) return alert("No data to export!");
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        const now = new Date();
        const dateString = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
        const timeString = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.setTextColor(109, 40, 217); 
        doc.text("INVENTORY STATUS REPORT", pageWidth / 2, 22, { align: 'center' });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(12);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated on: ${dateString} at ${timeString}`, pageWidth / 2, 32, { align: 'center' });

        let startY = 60;
        doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(109, 40, 217);
        doc.text("Statistics Summary:", 14, 50);
        doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(0, 0, 0);
        doc.text(`• Total Products: ${filteredProducts.length}`, 14, startY);
        doc.text(`• Total Value (Cost): Rs. ${totalInventoryValue.toLocaleString('en-IN')}`, 14, startY + 8);
        doc.text(`• Low Stock Items (< ${lowStockThreshold}): ${lowStockItems.length}`, 14, startY + 16);
        doc.text(`• Expired Items: ${expiredItems.length}`, 14, startY + 24);
        doc.text(`• Discounted Items: ${discountedItems.length}`, 14, startY + 32);

        const tableColumn = ["Name", "Origin", "Supplier", "Category", "SubCategory", "Stock", "Cost Price", "Retail Price", "Discount", "Location"];
        const tableRows = filteredProducts.map(p => [
            p.Name, p.Source || "Inventory", p.Supplier || "N/A", p.Category, p.SubCategory, 
            `${p.Quantity} ${p.UnitOfMeasure}`, `Rs. ${p.CostPrice}`, `Rs. ${p.RetailPrice}`, `Rs. ${p.Discount || 0}`, p.Location || "N/A"
        ]);

        autoTable(doc, {
            head: [tableColumn], body: tableRows, startY: 105, theme: 'grid',
            headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255], fontStyle: 'bold' }
        });

        doc.save("Inventory_Status_Report.pdf");
    };

    const handleSaveThreshold = () => {
        if (tempThreshold >= 0) {
            setLowStockThreshold(tempThreshold);
            setShowThresholdSettings(false);
        }
    };

    const handleOpenModal = useCallback((modalType) => {
        setActiveModal(modalType);
    }, []);

    const handleCloseModal = useCallback(() => {
        setActiveModal(null);
        setShowThresholdSettings(false);
    }, []);

    // Memoized modal content to prevent blinking
    const modalContent = useMemo(() => {
        if (!activeModal) return null;

        return (
            <>
                <div 
                    className="fixed inset-0 z-[99998] bg-black/60 backdrop-blur-sm"
                    onClick={handleCloseModal}
                />
                
                <div className="fixed inset-y-0 right-0 z-[99999] flex bg-white shadow-2xl w-full sm:w-[450px] md:w-[500px] h-full flex-col border-l border-white/20">
                    <div className={`px-6 py-5 flex justify-between items-center text-white shrink-0 ${activeModal === 'lowStock' ? 'bg-orange-500' : activeModal === 'expired' ? 'bg-rose-500' : 'bg-fuchsia-500'}`}>
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-black flex items-center gap-2">
                                {activeModal === 'lowStock' ? <AlertCircle/> : activeModal === 'expired' ? <Clock/> : <Percent/>}
                                {activeModal === 'lowStock' ? 'Low Stock Actions' : activeModal === 'expired' ? 'Expired Products List' : 'Discounted Products'}
                            </h3>
                            {activeModal === 'lowStock' && (
                                <button 
                                    onClick={() => {
                                        setTempThreshold(lowStockThreshold);
                                        setShowThresholdSettings(prev => !prev);
                                    }}
                                    className="hover:bg-white/20 p-2 rounded-full transition-colors ml-2"
                                    title="Set Low Stock Threshold"
                                >
                                    <Settings size={18} />
                                </button>
                            )}
                        </div>
                        <button onClick={handleCloseModal} className="hover:bg-white/20 p-2 rounded-full transition-colors"><X/></button>
                    </div>

                    {activeModal === 'lowStock' && showThresholdSettings && (
                        <div className="bg-orange-50 border-b border-orange-200 p-4">
                            <label className="block text-sm font-bold text-orange-800 mb-2">
                                Low Stock Threshold Value
                            </label>
                            <div className="flex gap-2">
                                <input 
                                    type="number" 
                                    min="0"
                                    value={tempThreshold}
                                    onChange={(e) => setTempThreshold(parseInt(e.target.value) || 0)}
                                    className="flex-1 px-3 py-2 border border-orange-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold"
                                />
                                <button 
                                    onClick={handleSaveThreshold}
                                    className="px-4 py-2 bg-orange-500 text-white rounded-lg font-bold hover:bg-orange-600 transition-colors"
                                >
                                    Apply
                                </button>
                            </div>
                            <p className="text-xs text-orange-600 mt-2 font-medium">
                                Products with quantity below {tempThreshold} will be flagged as low stock.
                            </p>
                        </div>
                    )}

                    <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1 bg-slate-50">
                        <table className="w-full text-left">
                            <thead className="text-slate-500 text-xs uppercase tracking-wider border-b-2 border-slate-200">
                                <tr>
                                    <th className="pb-3">Product Name</th>
                                    <th className="pb-3">Supplier Detail</th>
                                    <th className="pb-3 text-center">
                                        {activeModal === 'lowStock' ? 'Current Stock' : activeModal === 'expired' ? 'Expiry Date' : 'Discount Rate'}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {activeModalData.map(item => (
                                    <tr key={item.PID} className="border-b border-slate-200 last:border-0 hover:bg-white transition-colors">
                                        <td className="py-4 font-bold text-slate-800">{item.Name}</td>
                                        <td className="py-4">
                                            {item.Supplier ? (
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-violet-700">{item.Supplier}</span>
                                                    <span className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">Contact Supplier</span>
                                                </div>
                                            ) : <span className="text-slate-400 text-xs italic">Unknown Supplier</span>}
                                        </td>
                                        <td className="py-4 text-center font-black">
                                            {activeModal === 'lowStock' ? (
                                                <span className="bg-orange-100 text-orange-700 px-3 py-1 rounded-lg">{item.Quantity} {item.UnitOfMeasure}</span>
                                            ) : activeModal === 'expired' ? (
                                                <span className="bg-rose-100 text-rose-700 px-3 py-1 rounded-lg">{new Date(item.ExpDate).toLocaleDateString()}</span>
                                            ) : (
                                                <span className="bg-fuchsia-100 text-fuchsia-700 px-3 py-1 rounded-lg">Rs. {item.Discount}</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {activeModalData.length === 0 && (
                                    <tr><td colSpan="3" className="py-10 text-center font-bold text-slate-400">All clear! No items in this category.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </>
        );
    }, [activeModal, activeModalData, lowStockThreshold, showThresholdSettings, tempThreshold, handleCloseModal, handleSaveThreshold]);

    return (
        <LowStockContext.Provider value={lowStockThreshold}>
            <div className="h-full font-['Inter',sans-serif]">
                {isWizardOpen ? (
                    <AddInventoryWizard 
                        onClose={() => setIsWizardOpen(false)} 
                        onSuccess={() => { setIsWizardOpen(false); loadInitialData(); }}
                        editItem={productToEdit} 
                    />
                ) : (
                    <div className="min-h-full py-6 sm:py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-violet-200 via-slate-100 to-fuchsia-200 relative overflow-hidden">
                        
                        <div className="absolute top-0 left-0 w-96 h-96 bg-violet-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
                        <div className="absolute top-0 right-0 w-96 h-96 bg-fuchsia-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
                        <div className="absolute -bottom-8 left-20 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

                        {/* Render Modal using Portal */}
                        {activeModal && createPortal(modalContent, document.body)}

                        <div onClick={() => setFilterMissingInfo(!filterMissingInfo)} className={`max-w-7xl mx-auto mb-6 p-4 rounded-2xl cursor-pointer transition-all duration-300 shadow-sm border ${filterMissingInfo ? 'bg-orange-500 text-white border-orange-600 shadow-orange-500/20' : 'bg-orange-100/80 text-orange-800 border-orange-200 hover:bg-orange-200'} relative z-10`}>
                            <div className="flex items-start sm:items-center gap-3">
                                <AlertTriangle className={`w-6 h-6 shrink-0 mt-0.5 sm:mt-0 ${filterMissingInfo ? 'text-white' : 'text-orange-500'}`}/>
                                <div>
                                    <h4 className="font-black text-sm sm:text-base leading-tight">ACTION REQUIRED: Incomplete Inventory Data</h4>
                                    <p className={`text-xs sm:text-sm font-semibold mt-1 ${filterMissingInfo ? 'text-orange-100' : 'text-orange-700'}`}>
                                        Please ensure you fill out the Storage Location, Manufacturing Date, and Expiry Date for all products. 
                                        <span className="underline ml-1 font-black">{filterMissingInfo ? 'Click to clear filter.' : 'Click here to view incomplete items.'}</span>
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="max-w-7xl mx-auto relative z-10 space-y-6 sm:space-y-8 animate-fade-in-up">
                            
                            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 sm:gap-6 mt-4 sm:mt-0">
                                <div className="w-full text-center lg:text-left">
                                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-black tracking-tight drop-shadow-sm">
                                        POS <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-600 to-fuchsia-600">Inventory</span>
                                    </h1>
                                    <p className="text-slate-800 text-xs sm:text-sm md:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                                        Effortlessly manage your stock, categories, and pricing.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
                                <div className="bg-white/80 backdrop-blur-xl px-5 sm:px-6 py-4 sm:py-5 rounded-[1.5rem] sm:rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg transition-all">
                                    <div className="p-3 bg-gradient-to-br from-violet-400 to-fuchsia-500 text-white rounded-xl shadow-inner"><Package size={20}/></div>
                                    <div>
                                        <p className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">Total Products</p>
                                        <p className="text-xl sm:text-2xl font-black text-black">{products.length}</p>
                                    </div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-5 sm:px-6 py-4 sm:py-5 rounded-[1.5rem] sm:rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg transition-all">
                                    <div className="p-3 bg-gradient-to-br from-emerald-400 to-teal-500 text-white rounded-xl shadow-inner"><DollarSign size={20}/></div>
                                    <div>
                                        <p className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">Total Value</p>
                                        <p className="text-xl sm:text-2xl font-black text-black">Rs. {totalInventoryValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                                    </div>
                                </div>
                                <div onClick={() => handleOpenModal('lowStock')} className="bg-white/80 backdrop-blur-xl px-5 sm:px-6 py-4 sm:py-5 rounded-[1.5rem] sm:rounded-[2rem] border border-orange-100 shadow-sm flex items-center gap-4 hover:shadow-orange-500/20 hover:-translate-y-1 transition-all cursor-pointer group">
                                    <div className="p-3 bg-gradient-to-br from-orange-400 to-amber-500 text-white rounded-xl shadow-inner group-hover:scale-110 transition-transform"><AlertCircle size={20}/></div>
                                    <div>
                                        <p className="text-[10px] sm:text-xs font-bold text-orange-600 uppercase tracking-wider">Low Stock (&lt;{lowStockThreshold})</p>
                                        <p className="text-xl sm:text-2xl font-black text-black">{lowStockItems.length} <span className="text-[10px] font-normal text-orange-500 underline ml-1 opacity-0 group-hover:opacity-100 transition-opacity">Click to view</span></p>
                                    </div>
                                </div>
                                <div onClick={() => handleOpenModal('expired')} className="bg-white/80 backdrop-blur-xl px-5 sm:px-6 py-4 sm:py-5 rounded-[1.5rem] sm:rounded-[2rem] border border-rose-100 shadow-sm flex items-center gap-4 hover:shadow-rose-500/20 hover:-translate-y-1 transition-all cursor-pointer group">
                                    <div className="p-3 bg-gradient-to-br from-rose-400 to-red-500 text-white rounded-xl shadow-inner group-hover:scale-110 transition-transform"><Clock size={20}/></div>
                                    <div>
                                        <p className="text-[10px] sm:text-xs font-bold text-rose-600 uppercase tracking-wider">Expired</p>
                                        <p className="text-xl sm:text-2xl font-black text-black">{expiredItems.length} <span className="text-[10px] font-normal text-rose-500 underline ml-1 opacity-0 group-hover:opacity-100 transition-opacity">Click to view</span></p>
                                    </div>
                                </div>
                                <div onClick={() => handleOpenModal('discounted')} className="bg-white/80 backdrop-blur-xl px-5 sm:px-6 py-4 sm:py-5 rounded-[1.5rem] sm:rounded-[2rem] border border-fuchsia-100 shadow-sm flex items-center gap-4 hover:shadow-fuchsia-500/20 hover:-translate-y-1 transition-all cursor-pointer group">
                                    <div className="p-3 bg-gradient-to-br from-fuchsia-400 to-pink-500 text-white rounded-xl shadow-inner group-hover:scale-110 transition-transform"><Percent size={20}/></div>
                                    <div>
                                        <p className="text-[10px] sm:text-xs font-bold text-fuchsia-600 uppercase tracking-wider">Discounted</p>
                                        <p className="text-xl sm:text-2xl font-black text-black">{discountedItems.length} <span className="text-[10px] font-normal text-fuchsia-500 underline ml-1 opacity-0 group-hover:opacity-100 transition-opacity">Click to view</span></p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col lg:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 sm:pl-5 rounded-[1.5rem] sm:rounded-[2rem] shadow-xl shadow-violet-900/5 border border-white">
                                <div className="flex w-full lg:w-[500px] gap-2">
                                    <div className="relative flex-1">
                                        <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-violet-400" />
                                        <input 
                                            type="text" 
                                            placeholder="Search inventory..." 
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="w-full pl-11 pr-4 py-3 sm:py-3.5 bg-white/50 border border-violet-100 rounded-xl sm:rounded-2xl outline-none focus:ring-2 focus:ring-violet-400 text-slate-800 font-bold transition-all shadow-sm"
                                        />
                                    </div>
                                    <button onClick={loadInitialData} className="bg-violet-100 text-violet-700 hover:bg-violet-200 p-3 sm:p-3.5 rounded-xl sm:rounded-2xl flex items-center justify-center transition-colors" title="Refresh Data">
                                        <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
                                    </button>
                                </div>

                                <div className="flex flex-col sm:flex-row flex-wrap lg:flex-nowrap gap-2 sm:gap-3 w-full lg:w-auto">
                                    <div className="grid grid-cols-2 sm:flex sm:flex-row gap-2 w-full sm:w-auto">
                                        <button onClick={handleExportPDF} className="flex items-center justify-center gap-1.5 bg-white border border-rose-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 px-4 py-3 rounded-xl font-bold transition-all shadow-sm text-sm"><FileText size={16}/> PDF</button>
                                        <button onClick={downloadMasterDemo} className="flex items-center justify-center gap-1.5 bg-white border border-orange-200 text-orange-600 hover:text-white hover:border-orange-500 hover:bg-orange-500 px-4 py-3 rounded-xl font-bold transition-all shadow-sm text-sm"><Download size={16}/> Demo</button>
                                        <label className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 bg-white border border-green-200 text-green-600 hover:text-white hover:border-green-500 hover:bg-green-500 px-4 py-3 rounded-xl font-bold cursor-pointer transition-all shadow-sm text-sm">
                                            <Upload size={16}/> Import Excel
                                            <input type="file" accept=".xlsx" onChange={handleMasterExcelUpload} className="hidden"/>
                                        </label>
                                    </div>
                                    <button onClick={() => { setProductToEdit(null); setIsWizardOpen(true); }} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white px-6 py-3 rounded-xl font-black shadow-lg shadow-violet-500/30 transform hover:-translate-y-1 transition-all">
                                        <Plus size={20} /> Add Items
                                    </button>
                                </div>
                            </div>

                            <InventoryList 
                                products={filteredProducts} 
                                onEdit={(p) => { setProductToEdit(p); setIsWizardOpen(true); }} 
                                onDelete={handleDeleteProduct}
                                lowStockThreshold={lowStockThreshold}
                            />

                        </div>
                    </div>
                )}
            </div>
        </LowStockContext.Provider>
    );
}

function InventoryList({ products, onEdit, onDelete, lowStockThreshold }) {
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10; 
    const [sortConfig, setSortConfig] = useState({ key: 'Name', direction: 'asc' });

    useEffect(() => {
        setCurrentPage(1);
    }, [products.length]);

    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const sortedProducts = [...products].sort((a, b) => {
        if (!sortConfig.key) return 0;

        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        if (sortConfig.key === 'Hierarchy') {
            aValue = `${a.Category} ${a.SubCategory}`.toLowerCase();
            bValue = `${b.Category} ${b.SubCategory}`.toLowerCase();
        } 
        else if (sortConfig.key === 'ExpDate') {
            if (!a.ExpDate) return 1;
            if (!b.ExpDate) return -1;
            aValue = new Date(a.ExpDate).getTime();
            bValue = new Date(b.ExpDate).getTime();
        }
        else if (typeof aValue === 'string') {
            aValue = aValue.toLowerCase();
            bValue = (bValue || '').toLowerCase();
        }

        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
    });

    const totalPages = Math.ceil(sortedProducts.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentProducts = sortedProducts.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => {
        setCurrentPage(pageNumber);
    };

    const SortableHeader = ({ label, columnKey, align = 'left' }) => {
        const isActive = sortConfig.key === columnKey;
        return (
            <th 
                className={`p-5 whitespace-nowrap cursor-pointer hover:bg-violet-500/10 transition-colors group select-none text-${align}`} 
                onClick={() => handleSort(columnKey)}
            >
                <div className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
                    {label}
                    <div className="flex flex-col opacity-40 group-hover:opacity-100 transition-opacity">
                        {isActive ? (
                            sortConfig.direction === 'asc' 
                                ? <ChevronUp className="w-3.5 h-3.5 text-violet-900 stroke-[3]" /> 
                                : <ChevronDown className="w-3.5 h-3.5 text-violet-900 stroke-[3]" />
                        ) : (
                            <>
                                <ChevronUp className="w-2.5 h-2.5 -mb-[3px]" />
                                <ChevronDown className="w-2.5 h-2.5" />
                            </>
                        )}
                    </div>
                </div>
            </th>
        );
    };

    return (
        <div className="relative group p-1 md:p-1.5 rounded-[1.5rem] sm:rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br from-violet-400 via-fuchsia-500 to-violet-600 shadow-2xl font-['Inter',sans-serif]">
            <div className="bg-white/95 backdrop-blur-xl rounded-[1.3rem] sm:rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                <div className="hidden xl:block overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                        <thead className="text-violet-900 uppercase text-xs font-black tracking-[0.15em]">
                            <tr>
                                <SortableHeader label="Product Info" columnKey="Name" />
                                <SortableHeader label="Origin" columnKey="Source" />
                                <SortableHeader label="Supplier" columnKey="Supplier" />
                                <SortableHeader label="Hierarchy" columnKey="Hierarchy" />
                                <SortableHeader label="Stock" columnKey="Quantity" align="center" />
                                <SortableHeader label="Cost / Retail" columnKey="CostPrice" align="right" />
                                <SortableHeader label="Loc/Mfg/Exp" columnKey="ExpDate" />
                                <th className="p-5 text-center whitespace-nowrap cursor-default">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.length === 0 ? (
                                <tr><td colSpan="8" className="p-16 text-center text-black font-bold uppercase tracking-widest text-sm">No inventory items found.</td></tr>
                            ) : (
                                currentProducts.map((p) => (
                                    <InventoryRow 
                                        key={p.PID} 
                                        p={p} 
                                        onEdit={onEdit} 
                                        onDelete={onDelete}
                                        lowStockThreshold={lowStockThreshold}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="xl:hidden p-3 sm:p-4 space-y-3 sm:space-y-4">
                    {currentProducts.map((p) => (
                        <InventoryCard 
                            key={p.PID} 
                            p={p} 
                            onEdit={onEdit} 
                            onDelete={onDelete}
                            lowStockThreshold={lowStockThreshold}
                        />
                    ))}
                </div>

                {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t border-violet-50 bg-white/50 gap-4">
                        <span className="text-sm text-slate-500 font-medium">
                            Showing <span className="font-bold text-violet-700">{indexOfFirstItem + 1}</span> to <span className="font-bold text-violet-700">{Math.min(indexOfLastItem, sortedProducts.length)}</span> of <span className="font-bold text-violet-700">{sortedProducts.length}</span> entries
                        </span>
                        
                        <div className="flex items-center gap-2">
                            <button 
                                onClick={() => handlePageChange(currentPage - 1)} 
                                disabled={currentPage === 1}
                                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-violet-50 hover:text-violet-600 hover:border-violet-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"
                            >
                                <ChevronLeft size={20} />
                            </button>
                            
                            <div className="hidden sm:flex gap-1">
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                    <button
                                        key={number}
                                        onClick={() => handlePageChange(number)}
                                        className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${currentPage === number ? 'bg-gradient-to-tr from-violet-600 to-fuchsia-400 text-white shadow-md shadow-violet-500/30' : 'text-slate-600 hover:bg-violet-50 hover:text-violet-600'}`}
                                    >
                                        {number}
                                    </button>
                                ))}
                            </div>
                            <span className="sm:hidden text-sm font-bold text-violet-700 px-2">
                                Page {currentPage} / {totalPages}
                            </span>

                            <button 
                                onClick={() => handlePageChange(currentPage + 1)} 
                                disabled={currentPage === totalPages}
                                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-violet-50 hover:text-violet-600 hover:border-violet-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"
                            >
                                <ChevronRight size={20} />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

const InventoryRow = ({ p, onEdit, onDelete, lowStockThreshold }) => {
    const isLowStock = p.Quantity < lowStockThreshold;
    const isExpired = p.ExpDate && new Date(p.ExpDate) < new Date();
    const isMissingInfo = !p.Location || !p.MfgDate || !p.ExpDate;
    const isFromInventory = p.Source !== "Purchases";

    let rowBg = 'bg-white hover:bg-violet-50/40';
    if (isLowStock) rowBg = 'bg-orange-50/40';
    else if (isExpired) rowBg = 'bg-rose-50/40';
    else if (isFromInventory) rowBg = 'bg-amber-50/20';

    return (
        <tr className={`group/row shadow-sm border border-slate-100 transition-all duration-300 rounded-2xl ${rowBg}`}>
            <td className="p-5 rounded-l-2xl">
                <div className="flex items-center gap-3">
                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-violet-600 to-fuchsia-400 flex items-center justify-center text-white shadow-md group-hover/row:scale-110 transition-transform shrink-0"><Tag/></div>
                    <div>
                        <span className="block text-sm font-extrabold text-black">{p.Name}</span>
                        <span className="block font-bold text-black text-xs font-mono">{p.Barcode || 'NO-BARCODE'}</span>
                    </div>
                </div>
            </td>
            
            <td className="p-5">
                <div className="relative group/tooltip flex items-center w-max cursor-help">
                    {isFromInventory ? (
                        <span className="flex items-center gap-1.5 font-bold text-xs text-amber-600 bg-amber-100 px-2.5 py-1 rounded-md">
                            <Cloud size={14}/> Direct Add
                        </span>
                    ) : (
                        <span className="flex items-center gap-1.5 font-bold text-xs text-emerald-600 bg-emerald-100 px-2.5 py-1 rounded-md">
                            <CheckCircle size={14}/> Purchase
                        </span>
                    )}
                    
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 hidden group-hover/tooltip:block w-48 p-2 bg-slate-800 text-white text-[10px] text-center rounded-lg shadow-xl z-50 pointer-events-none">
                        {isFromInventory 
                            ? "Added manually from Inventory. Please ensure you add a purchase invoice against this to maintain accounting records." 
                            : "Verified origin. Linked to a Purchase Invoice."}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
                    </div>
                </div>
            </td>

            <td className="p-5">
                <span className="flex items-center gap-2 font-bold text-xs text-black"><Building2 size={14} className="text-violet-600"/> {p.Supplier || 'N/A'}</span>
            </td>
            <td className="p-5">
                <div className="space-y-1">
                    <span className="inline-block bg-slate-100 text-black px-2.5 py-1 rounded-md text-[10px] font-black uppercase">{p.Category}</span><br/>
                    <span className="inline-block bg-violet-100 text-violet-700 px-2.5 py-1 rounded-md text-[10px] font-black uppercase">{p.SubCategory}</span>
                </div>
            </td>
            <td className="p-5 text-center">
                <span className={`inline-flex px-3 py-1.5 rounded-lg text-sm font-black border ${isLowStock ? 'bg-orange-100 text-orange-700 border-orange-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                    {p.Quantity} <span className="text-[10px] font-bold opacity-70 ml-1">{p.UnitOfMeasure}</span>
                </span>
            </td>
            <td className="p-5 text-right">
                <div className="text-xs font-black text-black line-through">Rs. {(p.CostPrice || 0).toLocaleString('en-IN')}</div>
                <div className="text-sm font-black text-violet-700">Rs. {(p.RetailPrice || 0).toLocaleString('en-IN')}</div>
            </td>
            <td className="p-5">
                <div className="text-[10px] font-bold space-y-1">
                    <p className={`${p.Location ? 'text-black' : 'text-rose-500'}`}>Loc: {p.Location || 'MISSING'}</p>
                    <p className={`${p.MfgDate ? 'text-black' : 'text-rose-500'}`}>Mfg: {p.MfgDate ? new Date(p.MfgDate).toLocaleDateString() : 'MISSING'}</p>
                    <p className={`${p.ExpDate ? 'text-black' : 'text-rose-500'}`}>Exp: {p.ExpDate ? new Date(p.ExpDate).toLocaleDateString() : 'MISSING'}</p>
                </div>
            </td>
            <td className="p-5 rounded-r-2xl text-center">
                <div className="flex justify-center gap-1.5">
                    <button onClick={() => onEdit(p)} className="p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white"><Edit className="w-4 h-4"/></button>
                    <button onClick={() => onDelete(p.PID)} className="p-2.5 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-600 hover:text-white"><Trash2 className="w-4 h-4"/></button>
                </div>
            </td>
        </tr>
    );
};

const InventoryCard = ({ p, onEdit, onDelete, lowStockThreshold }) => {
    const isFromInventory = p.Source !== "Purchases";
    const isLowStock = p.Quantity < lowStockThreshold;

    return (
        <div className={`p-4 rounded-2xl border shadow-sm space-y-3 ${isFromInventory ? 'bg-amber-50/30' : 'bg-white'}`}>
             <div className="flex justify-between items-start">
                 <div>
                     <h3 className="font-extrabold text-slate-800 text-base">{p.Name}</h3>
                     <p className="text-[10px] text-violet-500 font-bold uppercase">{p.Category} &gt; {p.SubCategory}</p>
                 </div>
                 <span className={`px-2 py-1 rounded font-black text-xs ${isLowStock ? 'bg-orange-100 text-orange-700' : 'bg-emerald-100 text-emerald-700'}`}>
                     {p.Quantity} {p.UnitOfMeasure}
                 </span>
             </div>
             <div className="text-[10px] space-y-1 font-bold">
                 <p className="text-slate-500"><Building2 size={12} className="inline mr-1"/> {p.Supplier || 'No Supplier'}</p>
                 <p className={p.Location ? 'text-slate-600' : 'text-rose-500'}>Loc: {p.Location || 'MISSING'}</p>
                 <div className="flex justify-between">
                     <p className={p.MfgDate ? 'text-slate-600' : 'text-rose-500'}>Mfg: {p.MfgDate ? new Date(p.MfgDate).toLocaleDateString() : 'MISSING'}</p>
                     <p className={p.ExpDate ? 'text-slate-600' : 'text-rose-500'}>Exp: {p.ExpDate ? new Date(p.ExpDate).toLocaleDateString() : 'MISSING'}</p>
                 </div>
             </div>
             
             <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                <div className="flex items-center">
                    {isFromInventory ? (
                        <span className="flex items-center gap-1 font-bold text-[10px] text-amber-600 bg-amber-100 px-2 py-0.5 rounded-md">
                            <Cloud size={12}/> Direct Add
                        </span>
                    ) : (
                        <span className="flex items-center gap-1 font-bold text-[10px] text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded-md">
                            <CheckCircle size={12}/> Purchase
                        </span>
                    )}
                </div>
                <div className="flex gap-2">
                    <button onClick={() => onEdit(p)} className="p-2 bg-blue-50 text-blue-600 rounded-lg font-bold text-xs"><Edit className="w-4 h-4 inline"/></button>
                    <button onClick={() => onDelete(p.PID)} className="p-2 bg-rose-50 text-rose-500 rounded-lg font-bold text-xs"><Trash2 className="w-4 h-4 inline"/></button>
                </div>
             </div>
        </div>
    );
};
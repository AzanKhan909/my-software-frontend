// src/Components/Purchases/PurchaseList.jsx
import React, { useState, useEffect, useMemo, memo } from 'react';
import { 
    TrashIcon, 
    PencilSquareIcon, 
    EyeIcon, 
    DocumentArrowDownIcon,
    DocumentTextIcon,
    CalendarIcon,
    UserIcon,
    ChevronLeftIcon,   
    ChevronRightIcon,
    ChevronUpIcon,     
    ChevronDownIcon,
    PhotoIcon 
} from '@heroicons/react/24/outline';

export default function PurchaseList({ purchases = [], returns = [], onEdit, onDelete, onView, onDownload, onViewImage }) { 
    
    // --- PAGINATION & SORTING STATE ---
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    
    // Default sort by Bill Date (newest first)
    const [sortConfig, setSortConfig] = useState({ key: 'BillDate', direction: 'desc' });

    // Orange theme for regular purchases
    const theme = {
        primary: 'orange',
        primaryHex: '#ea580c',
        secondary: 'amber',
        gradientFrom: 'from-orange-600',
        gradientTo: 'to-amber-400',
        gradientBorderFrom: 'from-orange-400',
        gradientBorderVia: 'via-amber-500',
        gradientBorderTo: 'to-orange-600',
        bg50: 'bg-orange-50',
        bg100: 'bg-orange-100',
        text600: 'text-orange-600',
        text700: 'text-orange-700',
        text800: 'text-orange-800',
        text900: 'text-orange-900',
        hoverBg50: 'hover:bg-orange-50/40',
        hoverBg500: 'hover:bg-orange-500/10',
        shadow: 'shadow-orange-500/30',
        border200: 'border-orange-200',
        ring400: 'ring-orange-400',
    };

    // Reset to page 1 only when the total number of purchases changes
    useEffect(() => {
        setCurrentPage(1);
    }, [purchases?.length || 0]);

    // --- SORTING LOGIC ---
    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    // 🚀 OPTIMIZATION: useMemo prevents the table from re-sorting on every keystroke/render
    const sortedPurchases = useMemo(() => {
        if (!purchases || purchases.length === 0) return [];

        const getAdjustedValues = (p) => {
            const billReturns = returns?.filter(r => r.BillNo === p.BillNo) || [];
            const totalRefunded = billReturns.reduce((sum, r) => sum + r.TotalRefundAmount, 0);
            return {
                TotalAmount: (p.TotalAmount || 0) - totalRefunded,
                Remaining: Math.max(0, (p.TotalAmount || 0) - (p.PaidAmount || 0) - totalRefunded),
            };
        };

        return [...purchases].sort((a, b) => {
            if (!sortConfig.key) return 0;

            let aValue = a[sortConfig.key];
            let bValue = b[sortConfig.key];

            // Handle dynamically adjusted numeric columns
            if (sortConfig.key === 'TotalAmount' || sortConfig.key === 'Remaining') {
                aValue = getAdjustedValues(a)[sortConfig.key];
                bValue = getAdjustedValues(b)[sortConfig.key];
            } 
            // Handle dates
            else if (sortConfig.key === 'BillDate') {
                aValue = new Date(a.BillDate || 0).getTime();
                bValue = new Date(b.BillDate || 0).getTime();
            } 
            // Handle strings (case-insensitive)
            else if (typeof aValue === 'string') {
                aValue = aValue.toLowerCase();
                bValue = (bValue || '').toLowerCase();
            }

            // Apply sorting direction
            if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
            if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [purchases, returns, sortConfig]); // Only recalculate when these 3 change

    // --- PAGINATION CALCULATIONS ---
    const totalPages = Math.ceil(sortedPurchases.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentPurchases = sortedPurchases.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => {
        setCurrentPage(pageNumber);
    };

    // --- SUB-COMPONENT: Reusable Sortable Table Header ---
    const SortableHeader = ({ label, columnKey, align = 'left' }) => {
        const isActive = sortConfig.key === columnKey;
        return (
            <th 
                className={`p-3 whitespace-nowrap cursor-pointer hover:bg-${theme.primary}-500/10 transition-colors group select-none text-${align}`} 
                onClick={() => handleSort(columnKey)}
            >
                <div className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
                    {label}
                    <div className="flex flex-col opacity-40 group-hover:opacity-100 transition-opacity">
                        {isActive ? (
                            sortConfig.direction === 'asc' 
                                ? <ChevronUpIcon className={`w-3.5 h-3.5 ${theme.text900} stroke-[3]`} /> 
                                : <ChevronDownIcon className={`w-3.5 h-3.5 ${theme.text900} stroke-[3]`} />
                        ) : (
                            <>
                                <ChevronUpIcon className="w-2.5 h-2.5 -mb-[3px]" />
                                <ChevronDownIcon className="w-2.5 h-2.5" />
                            </>
                        )}
                    </div>
                </div>
            </th>
        );
    };

    // --- Helper function to open invoice document in new tab ---
    const handleViewInvoiceImage = (base64String) => {
        if (!base64String) return;
        
        try {
            const byteCharacters = atob(base64String);
            
            // Check for PDF magic bytes (%PDF-)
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
            
            // Check for PNG magic bytes
            const firstFourBytes = byteCharacters.substring(0, 4);
            const charCodes = [];
            for (let i = 0; i < firstFourBytes.length; i++) {
                charCodes.push(byteCharacters.charCodeAt(i));
            }
            
            if (charCodes[0] === 0x89 && charCodes[1] === 0x50 && charCodes[2] === 0x4E && charCodes[3] === 0x47) {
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
            
            // Check for JPEG magic bytes
            if (charCodes[0] === 0xFF && charCodes[1] === 0xD8 && charCodes[2] === 0xFF) {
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
            
            // Fallback
            const imgUrl = `data:image/jpeg;base64,${base64String}`;
            window.open(imgUrl, '_blank');
            
        } catch (e) {
            console.error("Error viewing document:", e);
            try {
                window.open(`data:image/jpeg;base64,${base64String}`, '_blank');
            } catch (err) {
                alert("Unable to open document. The file format may not be supported.");
            }
        }
    };

    // Early return if purchases is not available
    if (!purchases || !Array.isArray(purchases)) {
        return (
            <div className="relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br from-orange-400 via-amber-500 to-orange-600 shadow-2xl font-['Inter',sans-serif]">
                <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                    <div className="p-20 text-center space-y-4">
                        <div className="inline-block p-8 rounded-full bg-orange-50 text-orange-900/30 animate-pulse">
                            <DocumentTextIcon className="w-20 h-20 opacity-30"/>
                        </div>
                        <p className="text-black font-bold tracking-widest uppercase text-sm">Loading Purchase Records...</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={`relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br ${theme.gradientBorderFrom} ${theme.gradientBorderVia} ${theme.gradientBorderTo} shadow-2xl font-['Inter',sans-serif]`}>
            {/* Inner Container */}
            <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                
                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                        <thead className={`${theme.text900} uppercase text-[11px] font-black tracking-[0.15em]`}>
                            <tr>
                                <SortableHeader label="Bill Info" columnKey="BillNo" />
                                <SortableHeader label="Supplier" columnKey="Supplier" />
                                <SortableHeader label="Timeline" columnKey="BillDate" />
                                <SortableHeader label="Status" columnKey="PaymentStatus" />
                                <SortableHeader label="Total" columnKey="TotalAmount" align="right" />
                                <SortableHeader label="Bank Payment" columnKey="PaidAmount" align="right" />
                                <SortableHeader label="Due" columnKey="Remaining" align="right" />
                                <th className="p-3 text-center whitespace-nowrap cursor-default">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {currentPurchases.map((p) => {
                                const billReturns = returns?.filter(r => r.BillNo === p.BillNo) || [];
                                const totalRefunded = billReturns.reduce((sum, r) => sum + r.TotalRefundAmount, 0);

                                return (
                                    <PurchaseRow 
                                        key={p.BillNo} 
                                        p={p} 
                                        refundedAmount={totalRefunded}
                                        onEdit={onEdit} 
                                        onDelete={onDelete} 
                                        onView={onView}
                                        onDownload={onDownload}
                                        onViewImage={handleViewInvoiceImage}
                                        theme={theme}
                                        isB2B={false}
                                    />
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Mobile & Tablet Card View */}
                <div className="lg:hidden p-4 space-y-4">
                    <div className="px-4 py-2 flex justify-between items-center">
                         <h2 className={`${theme.text900} uppercase text-sm font-black tracking-widest`}>Purchase Records</h2>
                         <div className={`text-xs ${theme.text700} font-bold ${theme.bg100} px-2 py-1 rounded-md`}>
                            Sorting by: {sortConfig.key.replace('Amount', '')}
                         </div>
                    </div>
                    {currentPurchases.map((p) => {
                        const billReturns = returns?.filter(r => r.BillNo === p.BillNo) || [];
                        const totalRefunded = billReturns.reduce((sum, r) => sum + r.TotalRefundAmount, 0);

                        return (
                            <PurchaseCard 
                                key={p.BillNo} 
                                p={p} 
                                refundedAmount={totalRefunded}
                                onEdit={onEdit} 
                                onDelete={onDelete}
                                onView={onView}
                                onDownload={onDownload}
                                onViewImage={handleViewInvoiceImage}
                                theme={theme}
                                isB2B={false}
                            />
                        );
                    })}
                </div>

                {/* Empty State */}
                {purchases.length === 0 && (
                    <div className="p-20 text-center space-y-4">
                        <div className={`inline-block p-8 rounded-full ${theme.bg50} ${theme.text900}/30 animate-pulse`}>
                            <DocumentTextIcon className="w-20 h-20 opacity-30"/>
                        </div>
                        <p className="text-black font-bold tracking-widest uppercase text-sm">No Purchase Records Found</p>
                    </div>
                )}

                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t border-orange-50 bg-white/50 gap-4">
                        <span className="text-sm text-slate-500 font-medium">
                            Showing <span className={`font-bold ${theme.text700}`}>{indexOfFirstItem + 1}</span> to <span className={`font-bold ${theme.text700}`}>{Math.min(indexOfLastItem, sortedPurchases.length)}</span> of <span className={`font-bold ${theme.text700}`}>{sortedPurchases.length}</span> entries
                        </span>
                        
                        <div className="flex items-center gap-2">
                            <button 
                                onClick={() => handlePageChange(currentPage - 1)} 
                                disabled={currentPage === 1}
                                className={`p-2 rounded-xl border border-slate-200 text-slate-600 ${theme.hoverBg50} ${theme.text600} ${theme.border200} disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all`}
                            >
                                <ChevronLeftIcon className="w-5 h-5" />
                            </button>
                            
                            <div className="hidden sm:flex gap-1">
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                    <button
                                        key={number}
                                        onClick={() => handlePageChange(number)}
                                        className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${currentPage === number ? `bg-gradient-to-tr ${theme.gradientFrom} ${theme.gradientTo} text-white shadow-md ${theme.shadow}` : `text-slate-600 ${theme.hoverBg50} ${theme.text600}`}`}
                                    >
                                        {number}
                                    </button>
                                ))}
                            </div>
                            <span className={`sm:hidden text-sm font-bold ${theme.text700} px-2`}>
                                Page {currentPage} / {totalPages}
                            </span>

                            <button 
                                onClick={() => handlePageChange(currentPage + 1)} 
                                disabled={currentPage === totalPages}
                                className={`p-2 rounded-xl border border-slate-200 text-slate-600 ${theme.hoverBg50} ${theme.text600} ${theme.border200} disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all`}
                            >
                                <ChevronRightIcon className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
            
            <div className="absolute -z-10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-orange-500/5 blur-[100px] pointer-events-none"></div>
        </div>
    );
}

// 🚀 OPTIMIZATION: `memo` lagane se sirf wahi row update hogi jo edit/delete hui hai
const PurchaseRow = memo(({ p, refundedAmount, onEdit, onDelete, onView, onDownload, onViewImage, theme, isB2B }) => { 
    const hasRefund = refundedAmount > 0;
    const adjustedTotal = p.TotalAmount - refundedAmount;
    const adjustedRemaining = Math.max(0, p.TotalAmount - p.PaidAmount - refundedAmount);

    const isActionBlocked = p.PaymentStatus === 'Paid' || p.PaymentStatus === 'Partial';

    return (
        <tr className={`group/row bg-white ${theme.hoverBg50} shadow-sm border border-slate-100 transition-all duration-300`}>
            <td className="p-3 rounded-l-2xl">
                <div className="flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-xl bg-gradient-to-tr ${theme.gradientFrom} ${theme.gradientTo} flex items-center justify-center text-white font-black shadow-md group-hover/row:scale-110 transition-transform shrink-0`}>
                        <DocumentTextIcon className="w-5 h-5" />
                    </div>
                    <div>
                        <span className={`block text-xs font-bold ${theme.text600} font-mono tracking-tight mb-0.5`}>#{p.BillNo}</span>
                        <span className="block font-extrabold text-black text-xs">{p.Items?.length || 0} Items</span>
                    </div>
                </div>
            </td>
            <td className="p-3">
                <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-extrabold text-black text-sm">
                        <UserIcon className="w-4 h-4 text-orange-500 shrink-0"/> 
                        {p.Supplier}
                    </div>
                    <div className="text-xs text-black font-semibold ml-5.5">{p.Contact}</div>
                </div>
            </td>
            <td className="p-3">
                <div className="text-[11px] font-bold text-black space-y-1">
                    <div className="flex items-center gap-1.5"><CalendarIcon className="w-3.5 h-3.5 shrink-0" /> Bill: {new Date(p.BillDate).toLocaleDateString('en-GB')}</div>
                    <div className={`flex items-center gap-1.5 ${theme.text600}`}><CalendarIcon className="w-3.5 h-3.5 shrink-0" /> Due: {new Date(p.DueDate).toLocaleDateString('en-GB')}</div>
                </div>
            </td>
            <td className="p-3">
                <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black inline-block shadow-sm whitespace-nowrap
                    ${p.PaymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 
                      p.PaymentStatus === 'Partial' ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-rose-100 text-rose-700 border border-rose-200'}`}>
                    {p.PaymentStatus}
                </span>
            </td>
            <td className="p-3 text-right">
                <div className="text-sm font-black text-black whitespace-nowrap">
                    {hasRefund ? (
                        <>
                            <span className="line-through text-slate-400 text-xs block">{p.TotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            <span className="text-rose-500" title={`Adjusted from Rs. ${p.TotalAmount}`}>{adjustedTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </>
                    ) : (
                        p.TotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })
                    )}
                </div>
            </td>
            <td className="p-3 text-right">
                <div className="text-sm font-black text-emerald-600 whitespace-nowrap">
                    {p.PaidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
            </td>
            <td className="p-3 text-right">
                <div className={`text-sm font-black whitespace-nowrap ${(adjustedRemaining > 0) ? 'text-red-500' : 'text-slate-400'}`}>
                    {(adjustedRemaining > 0 ? adjustedRemaining : 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                {hasRefund && <span className="text-[9px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded uppercase font-bold mt-1 inline-block">Credit Note</span>}
            </td>
            <td className="p-3 rounded-r-2xl text-center">
                <div className="flex justify-center gap-1.5">
                    <button onClick={() => onView(p)} title="View Bill" className="p-2 bg-slate-50 text-slate-600 rounded-lg hover:bg-slate-600 hover:text-white transition-colors"><EyeIcon className="w-4 h-4"/></button>
                    
                    {p.InvoicePicture && (
                        <button 
                            onClick={() => onViewImage(p.InvoicePicture)} 
                            title="View Invoice Document (Opens in new tab)" 
                            className="p-2 bg-purple-50 text-purple-600 rounded-lg hover:bg-purple-600 hover:text-white transition-colors"
                        >
                            <PhotoIcon className="w-4 h-4"/>
                        </button>
                    )}

                    <button onClick={() => onDownload(p)} title="Download PDF" className="p-2 bg-orange-50 text-orange-600 hover:bg-orange-600 rounded-lg hover:text-white transition-colors">
                        <DocumentArrowDownIcon className="w-4 h-4"/>
                    </button>
                    
                    <button 
                        onClick={() => !isActionBlocked && onEdit(p)} 
                        disabled={isActionBlocked}
                        title={isActionBlocked ? "Cannot edit a paid/partial bill" : "Edit Bill"} 
                        className={`p-2 rounded-lg transition-colors ${isActionBlocked ? 'bg-slate-100 text-slate-300 cursor-not-allowed' : 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white'}`}
                    >
                        <PencilSquareIcon className="w-4 h-4"/>
                    </button>
                    
                    <button 
                        onClick={() => !isActionBlocked && onDelete(p.BillNo)} 
                        disabled={isActionBlocked}
                        title={isActionBlocked ? "Cannot delete a paid/partial bill" : "Delete Bill"} 
                        className={`p-2 rounded-lg transition-colors ${isActionBlocked ? 'bg-slate-100 text-slate-300 cursor-not-allowed' : 'bg-rose-50 text-rose-500 hover:bg-rose-600 hover:text-white'}`}
                    >
                        <TrashIcon className="w-4 h-4"/>
                    </button>
                </div>
            </td>
        </tr>
    );
});

// 🚀 OPTIMIZATION: Mobile Card memoized for performance
const PurchaseCard = memo(({ p, refundedAmount, onEdit, onDelete, onView, onDownload, onViewImage, theme, isB2B }) => { 
    const hasRefund = refundedAmount > 0;
    const adjustedTotal = p.TotalAmount - refundedAmount;
    const adjustedRemaining = Math.max(0, p.TotalAmount - p.PaidAmount - refundedAmount);

    const isActionBlocked = p.PaymentStatus === 'Paid' || p.PaymentStatus === 'Partial';

    return (
        <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-lg space-y-4">
            <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
                <div className={`h-12 w-12 rounded-xl bg-gradient-to-tr ${theme.gradientFrom} ${theme.gradientTo} flex items-center justify-center text-white shadow-lg shrink-0`}>
                    <DocumentTextIcon className="w-6 h-6" />
                </div>
                <div className="flex-1">
                    <div className="flex justify-between items-start mb-1">
                        <span className={`block text-xs font-bold ${theme.text600} font-mono`}>#{p.BillNo}</span>
                        {hasRefund && <span className="bg-rose-100 text-rose-700 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">Credit Note</span>}
                    </div>
                    <h3 className="font-extrabold text-slate-800 text-base leading-tight">{p.Supplier}</h3>
                </div>
            </div>
            
            <div className="grid grid-cols-3 gap-2 text-sm bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div className="space-y-1 text-left">
                    <p className="text-[9px] uppercase font-black text-slate-400">Total</p>
                    <p className="font-black text-slate-800 break-all">
                        {hasRefund ? <span className="text-rose-500">{adjustedTotal.toLocaleString('en-IN')}</span> : p.TotalAmount.toLocaleString('en-IN')}
                    </p>
                </div>
                <div className="space-y-1 text-center border-x border-slate-200 px-1">
                    <p className="text-[9px] uppercase font-black text-slate-400">Bank Payment</p>
                    <p className="font-black text-emerald-600 break-all">{p.PaidAmount.toLocaleString('en-IN')}</p>
                </div>
                <div className="space-y-1 text-right">
                    <p className="text-[9px] uppercase font-black text-slate-400">Due</p>
                    <p className={`font-black break-all ${adjustedRemaining > 0 ? 'text-red-500' : 'text-slate-400'}`}>
                        {(adjustedRemaining > 0 ? adjustedRemaining : 0).toLocaleString('en-IN')}
                    </p>
                </div>
            </div>

            <div className="space-y-2 pt-2 text-xs">
                <div className="flex items-center justify-between font-medium text-slate-600">
                    <div className="flex items-center gap-1.5">
                        <CalendarIcon className="w-4 h-4 text-orange-500"/> 
                        {new Date(p.BillDate).toLocaleDateString('en-GB')}
                    </div>
                    <div className="flex items-center gap-1.5">
                        <UserIcon className="w-4 h-4 text-orange-500"/> 
                        {p.Contact}
                    </div>
                </div>
            </div>

            <div className={`grid ${p.InvoicePicture ? 'grid-cols-5' : 'grid-cols-4'} gap-2 pt-3 border-t border-slate-50 mt-2`}>
                <button onClick={() => onView(p)} className="flex justify-center p-2.5 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-600 hover:text-white transition-colors"><EyeIcon className="w-5 h-5"/></button>
                
                {p.InvoicePicture && (
                    <button 
                        onClick={() => onViewImage(p.InvoicePicture)} 
                        title="View Invoice Document (Opens in new tab)"
                        className="flex justify-center p-2.5 bg-purple-50 text-purple-600 rounded-xl hover:bg-purple-600 hover:text-white transition-colors"
                    >
                        <PhotoIcon className="w-5 h-5"/>
                    </button>
                )}

                <button 
                    onClick={() => onDownload(p)} 
                    className="flex justify-center p-2.5 bg-orange-50 text-orange-600 hover:bg-orange-600 rounded-xl hover:text-white transition-colors"
                >
                    <DocumentArrowDownIcon className="w-5 h-5"/>
                </button>
                
                <button 
                    onClick={() => !isActionBlocked && onEdit(p)} 
                    disabled={isActionBlocked}
                    className={`flex justify-center p-2.5 rounded-xl transition-colors ${isActionBlocked ? 'bg-slate-100 text-slate-300 cursor-not-allowed' : 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white'}`}
                >
                    <PencilSquareIcon className="w-5 h-5"/>
                </button>
                
                <button 
                    onClick={() => !isActionBlocked && onDelete(p.BillNo)} 
                    disabled={isActionBlocked}
                    className={`flex justify-center p-2.5 rounded-xl transition-colors ${isActionBlocked ? 'bg-slate-100 text-slate-300 cursor-not-allowed' : 'bg-rose-50 text-rose-500 hover:bg-rose-600 hover:text-white'}`}
                >
                    <TrashIcon className="w-5 h-5"/>
                </button>
            </div>
        </div>
    );
});
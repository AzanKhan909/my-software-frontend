// src/Components/Purchases/Supplier.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { 
    Search, Store, Building2, User, Phone, Mail, MapPin, 
    RefreshCw, FileText, FileSpreadsheet, Eye, 
    ChevronUp, ChevronDown, ChevronLeft, ChevronRight,
    Clock, Users, DollarSign, AlertCircle, TrendingUp,
    Receipt, CreditCard, RotateCcw, ArrowLeft, History,
    Wallet, BadgeCheck, Calendar, Truck, Plus, Edit, Trash2,
    X, Save, UserPlus, Download
} from 'lucide-react';
import { 
    getInventorySuppliers, 
    getB2BSuppliers, 
    createSupplier, 
    updateSupplier, 
    deleteSupplier 
} from '../../services/SupplierService';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Live Clock Component
const LiveClock = ({ format = 'full' }) => {
    const [time, setTime] = useState(new Date());
    useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    if (format === 'timeOnly') {
        return <span>{time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>;
    }
    
    return <span>{time.toLocaleString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>;
};

// Supplier Form Modal Component
const SupplierFormModal = ({ isOpen, onClose, onSave, supplier, isInventoryView, themeColors }) => {
    const [formData, setFormData] = useState({
        supplierName: '',
        contact: '',
        address: '',
        email: '',
        company: '',
        city: '',
        status: 'Active',
        notes: '',
        supplierType: isInventoryView ? 'Inventory' : 'B2B'
    });
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (supplier) {
            setFormData({
                supplierName: supplier.supplierName || supplier.SupplierName || '',
                contact: supplier.contact || supplier.Contact || '',
                address: supplier.address || supplier.Address || '',
                email: supplier.email || supplier.Email || '',
                company: supplier.company || supplier.Company || '',
                city: supplier.city || supplier.City || '',
                status: supplier.status || supplier.Status || 'Active',
                notes: supplier.notes || supplier.Notes || '',
                supplierType: isInventoryView ? 'Inventory' : 'B2B'
            });
        } else {
            setFormData({
                supplierName: '',
                contact: '',
                address: '',
                email: '',
                company: '',
                city: '',
                status: 'Active',
                notes: '',
                supplierType: isInventoryView ? 'Inventory' : 'B2B'
            });
        }
        setErrors({});
    }, [supplier, isOpen, isInventoryView]);

    const validate = () => {
        const newErrors = {};
        if (!formData.supplierName.trim()) newErrors.supplierName = 'Supplier name is required';
        if (!formData.contact.trim()) newErrors.contact = 'Contact number is required';
        if (formData.contact.trim() && !/^\d{11}$/.test(formData.contact.trim())) {
            newErrors.contact = 'Contact number must be exactly 11 digits';
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleContactChange = (e) => {
        const value = e.target.value.replace(/\D/g, '').slice(0, 11);
        setFormData({...formData, contact: value});
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validate()) return;

        setIsSubmitting(true);
        try {
            await onSave(formData, supplier?.id || supplier?.Id);
            onClose();
        } catch (error) {
            console.error('Error saving supplier:', error);
            alert('Failed to save supplier: ' + (error.response?.data?.message || error.message));
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm">
            <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className={`sticky top-0 bg-gradient-to-r ${themeColors.gradient} px-6 py-5 flex justify-between items-center text-white rounded-t-3xl z-10`}>
                    <div>
                        <h2 className="text-xl font-black flex items-center gap-2">
                            <UserPlus size={22} />
                            {supplier ? 'Edit' : 'Create'} {isInventoryView ? 'Inventory' : 'B2B'} Supplier
                        </h2>
                        <p className="text-white/80 text-sm mt-1">Fill in the supplier details below</p>
                    </div>
                    <button onClick={onClose} className="p-2 bg-white/20 hover:bg-white/40 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">
                                Supplier Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={formData.supplierName}
                                onChange={(e) => setFormData({...formData, supplierName: e.target.value})}
                                className={`w-full p-3 bg-white border ${errors.supplierName ? 'border-rose-300 bg-rose-50' : 'border-slate-200'} rounded-xl focus:border-${isInventoryView ? 'orange' : 'blue'}-400 outline-none font-medium transition-all`}
                                placeholder="Enter supplier name"
                            />
                            {errors.supplierName && <p className="text-rose-500 text-xs mt-1">{errors.supplierName}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">
                                Contact <span className="text-rose-500">*</span> (11 digits)
                            </label>
                            <input
                                type="tel"
                                value={formData.contact}
                                onChange={handleContactChange}
                                maxLength={11}
                                className={`w-full p-3 bg-white border ${errors.contact ? 'border-rose-300 bg-rose-50' : 'border-slate-200'} rounded-xl focus:border-${isInventoryView ? 'orange' : 'blue'}-400 outline-none font-medium transition-all`}
                                placeholder="03XXXXXXXXX"
                            />
                            {errors.contact && <p className="text-rose-500 text-xs mt-1">{errors.contact}</p>}
                            <p className="text-slate-400 text-[10px] mt-1">Enter exactly 11 digits (e.g., 03001234567)</p>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Email</label>
                            <input
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({...formData, email: e.target.value})}
                                className={`w-full p-3 bg-white border border-slate-200 rounded-xl focus:border-${isInventoryView ? 'orange' : 'blue'}-400 outline-none font-medium transition-all`}
                                placeholder="Email address"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Company</label>
                            <input
                                type="text"
                                value={formData.company}
                                onChange={(e) => setFormData({...formData, company: e.target.value})}
                                className={`w-full p-3 bg-white border border-slate-200 rounded-xl focus:border-${isInventoryView ? 'orange' : 'blue'}-400 outline-none font-medium transition-all`}
                                placeholder="Company name"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">City</label>
                            <input
                                type="text"
                                value={formData.city}
                                onChange={(e) => setFormData({...formData, city: e.target.value})}
                                className={`w-full p-3 bg-white border border-slate-200 rounded-xl focus:border-${isInventoryView ? 'orange' : 'blue'}-400 outline-none font-medium transition-all`}
                                placeholder="City"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Status</label>
                            <select
                                value={formData.status}
                                onChange={(e) => setFormData({...formData, status: e.target.value})}
                                className={`w-full p-3 bg-white border border-slate-200 rounded-xl focus:border-${isInventoryView ? 'orange' : 'blue'}-400 outline-none font-medium transition-all`}
                            >
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Address</label>
                            <textarea
                                value={formData.address}
                                onChange={(e) => setFormData({...formData, address: e.target.value})}
                                rows="3"
                                className={`w-full p-3 bg-white border border-slate-200 rounded-xl focus:border-${isInventoryView ? 'orange' : 'blue'}-400 outline-none font-medium transition-all resize-none`}
                                placeholder="Full address"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Notes</label>
                            <textarea
                                value={formData.notes}
                                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                                rows="2"
                                className={`w-full p-3 bg-white border border-slate-200 rounded-xl focus:border-${isInventoryView ? 'orange' : 'blue'}-400 outline-none font-medium transition-all resize-none`}
                                placeholder="Additional notes..."
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className={`px-6 py-3 bg-gradient-to-r ${themeColors.gradient} text-white rounded-xl font-bold hover:shadow-lg transition-all disabled:opacity-50 flex items-center gap-2`}
                        >
                            {isSubmitting ? (
                                <>Saving...</>
                            ) : (
                                <><Save size={18} /> {supplier ? 'Update' : 'Create'} Supplier</>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const SupplierManagement = () => {
    const [viewType, setViewType] = useState('inventory');
    const [stats, setStats] = useState({
        totalSuppliers: 0,
        totalPurchases: 0,
        totalPaid: 0,
        totalReturns: 0,
        totalOutstanding: 0
    });
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [viewSupplier, setViewSupplier] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isRefreshing, setIsRefreshing] = useState(false);
    
    // Form modal states
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState(null);
    
    const [sortField, setSortField] = useState('supplierName');
    const [sortDirection, setSortDirection] = useState('asc');
    
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const isInventoryView = viewType === 'inventory';
    const themeColors = isInventoryView
        ? { 
            primary: 'orange', 
            secondary: 'amber', 
            gradient: 'from-orange-500 to-amber-500',
            hoverGradient: 'from-orange-600 to-amber-600',
            lightBg: 'bg-orange-50',
            lightBorder: 'border-orange-200',
            textColor: 'text-orange-700',
            iconBg: 'from-orange-500 to-amber-500',
            shadow: 'shadow-orange-500/30',
            tableHover: 'hover:bg-orange-50/40',
            activeTab: 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md',
            inactiveTab: 'text-slate-600 hover:bg-slate-100'
        }
        : { 
            primary: 'blue', 
            secondary: 'indigo', 
            gradient: 'from-blue-500 to-indigo-500',
            hoverGradient: 'from-blue-600 to-indigo-600',
            lightBg: 'bg-blue-50',
            lightBorder: 'border-blue-200',
            textColor: 'text-blue-700',
            iconBg: 'from-blue-500 to-indigo-500',
            shadow: 'shadow-blue-500/30',
            tableHover: 'hover:bg-blue-50/40',
            activeTab: 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-md',
            inactiveTab: 'text-slate-600 hover:bg-slate-100'
        };

    useEffect(() => {
        loadData();
    }, [viewType]);

    useEffect(() => {
        setCurrentPage(1);
    }, [suppliers.length, searchQuery]);

    const loadData = async () => {
        setIsRefreshing(true);
        setLoading(true);
        try {
            const res = isInventoryView ? await getInventorySuppliers() : await getB2BSuppliers();
            
            // Handle response structure
            if (res && (res.success || res.data?.success)) {
                const innerData = res.data?.data || res.data || {};
                const list = innerData.suppliers || innerData.Suppliers || innerData.suppliersList || [];
                
                setSuppliers(list);
                setStats({
                    totalSuppliers: innerData.totalSuppliers || innerData.TotalSuppliers || list.length || 0,
                    totalPurchases: innerData.totalPurchases || innerData.TotalPurchases || 0,
                    totalPaid: innerData.totalPaid || innerData.TotalPaid || 0,
                    totalReturns: innerData.totalReturns || innerData.TotalReturns || 0,
                    totalOutstanding: innerData.totalOutstanding || innerData.TotalOutstanding || 0
                });
            }
        } catch (error) {
            console.error('Error loading suppliers:', error);
            setSuppliers([]);
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    };

    const handleCreateSupplier = () => {
        setEditingSupplier(null);
        setIsFormOpen(true);
    };

    const handleEditSupplier = (supplier) => {
        setEditingSupplier(supplier);
        setIsFormOpen(true);
    };

    const handleDeleteSupplier = async (supplier) => {
        const name = supplier.supplierName || supplier.SupplierName || 'this supplier';
        const totalBills = supplier.totalBills || supplier.TotalBills || 0;
        
        if (totalBills > 0) {
            alert(`Cannot delete ${name}. This supplier has ${totalBills} purchase bill(s). Please delete all bills associated with this supplier first.`);
            return;
        }
        
        if (!window.confirm(`Are you sure you want to delete ${name}? This action cannot be undone.`)) {
            return;
        }
        
        try {
            const id = supplier.id || supplier.Id;
            await deleteSupplier(id);
            alert('Supplier deleted successfully.');
            loadData();
        } catch (error) {
            console.error('Error deleting supplier:', error);
            alert('Failed to delete supplier: ' + (error.response?.data?.message || error.message));
        }
    };

    const handleSaveSupplier = async (formData, id) => {
        if (id) {
            await updateSupplier(id, formData);
            alert('Supplier updated successfully.');
        } else {
            await createSupplier(formData);
            alert('Supplier created successfully.');
        }
        loadData();
    };

    const filteredSuppliers = useMemo(() => {
        const query = searchQuery.toLowerCase().trim();
        if (!query) return suppliers;
        return suppliers.filter(supplier => {
            const name = (supplier.supplierName || supplier.SupplierName || '').toLowerCase();
            const contact = (supplier.contact || supplier.Contact || '').toLowerCase();
            const address = (supplier.address || supplier.Address || '').toLowerCase();
            const email = (supplier.email || supplier.Email || '').toLowerCase();
            return name.includes(query) || contact.includes(query) || address.includes(query) || email.includes(query);
        });
    }, [suppliers, searchQuery]);

    const sortedSuppliers = useMemo(() => {
        const sorted = [...filteredSuppliers];
        sorted.sort((a, b) => {
            let aVal = a[sortField] || a[sortField.charAt(0).toUpperCase() + sortField.slice(1)] || '';
            let bVal = b[sortField] || b[sortField.charAt(0).toUpperCase() + sortField.slice(1)] || '';
            
            if (['totalPurchases', 'outstandingBalance', 'totalPaid', 'totalReturns', 'TotalPurchases', 'OutstandingBalance', 'TotalPaid', 'TotalReturns'].includes(sortField)) {
                aVal = Number(aVal) || 0;
                bVal = Number(bVal) || 0;
            }
            
            if (typeof aVal === 'string') {
                return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
            }
            return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
        });
        return sorted;
    }, [filteredSuppliers, sortField, sortDirection]);

    const totalPages = Math.ceil(sortedSuppliers.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentSuppliers = sortedSuppliers.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => setCurrentPage(pageNumber);

    const handleView = (supplier) => {
        const normalizedSupplier = {
            ...supplier,
            supplierName: supplier.supplierName || supplier.SupplierName || 'Unknown',
            contact: supplier.contact || supplier.Contact || 'N/A',
            address: supplier.address || supplier.Address || '',
            email: supplier.email || supplier.Email || '',
            city: supplier.city || supplier.City || '',
            company: supplier.company || supplier.Company || '',
            taxNumber: supplier.taxNumber || supplier.TaxNumber || '',
            status: supplier.status || supplier.Status || 'Active',
            createdAt: supplier.createdAt || supplier.CreatedAt || null,
            totalBills: supplier.totalBills || supplier.TotalBills || 0,
            totalPurchases: supplier.totalPurchases || supplier.TotalPurchases || 0,
            totalPaid: supplier.totalPaid || supplier.TotalPaid || 0,
            totalReturns: supplier.totalReturns || supplier.TotalReturns || 0,
            outstandingBalance: supplier.outstandingBalance || supplier.OutstandingBalance || 0,
            lastPurchaseDate: supplier.lastPurchaseDate || supplier.LastPurchaseDate || null,
            bills: (supplier.bills || supplier.Bills || []).map(bill => ({
                billNo: bill.billNo || bill.BillNo || 'N/A',
                billDate: bill.billDate || bill.BillDate || new Date().toISOString(),
                dueDate: bill.dueDate || bill.DueDate || new Date().toISOString(),
                totalAmount: bill.totalAmount || bill.TotalAmount || 0,
                paidAmount: bill.paidAmount || bill.PaidAmount || 0,
                returns: bill.returns || bill.Returns || 0,
                adjustedRemaining: bill.adjustedRemaining || bill.AdjustedRemaining || bill.remaining || bill.Remaining || 0,
                paymentStatus: bill.paymentStatus || bill.PaymentStatus || 'Pending'
            })),
            returnsList: (supplier.returnsList || supplier.ReturnsList || []).map(ret => ({
                returnNo: ret.returnNo || ret.ReturnNo || 'N/A',
                billNo: ret.billNo || ret.BillNo || 'N/A',
                returnDate: ret.returnDate || ret.ReturnDate || new Date().toISOString(),
                reason: ret.reason || ret.Reason || '',
                totalRefundAmount: ret.totalRefundAmount || ret.TotalRefundAmount || 0
            }))
        };
        setViewSupplier(normalizedSupplier);
    };

    const handleSort = (field) => {
        if (sortField === field) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortDirection('asc');
        }
    };

    const SortIcon = ({ field }) => {
        if (sortField !== field) return null;
        return sortDirection === 'asc' 
            ? <ChevronUp size={14} className={isInventoryView ? 'text-orange-500' : 'text-blue-500'} /> 
            : <ChevronDown size={14} className={isInventoryView ? 'text-orange-500' : 'text-blue-500'} />;
    };

    const exportToExcel = () => {
        if (!filteredSuppliers || filteredSuppliers.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredSuppliers.map(supplier => ({
            'Supplier Name': supplier.supplierName || supplier.SupplierName || '',
            'Contact': supplier.contact || supplier.Contact || '',
            'Email': supplier.email || supplier.Email || '',
            'Company': supplier.company || supplier.Company || '',
            'City': supplier.city || supplier.City || '',
            'Address': supplier.address || supplier.Address || '',
            'Total Bills': supplier.totalBills || supplier.TotalBills || 0,
            'Total Purchases': supplier.totalPurchases || supplier.TotalPurchases || 0,
            'Total Paid': supplier.totalPaid || supplier.TotalPaid || 0,
            'Total Returns': supplier.totalReturns || supplier.TotalReturns || 0,
            'Outstanding': supplier.outstandingBalance || supplier.OutstandingBalance || 0,
            'Status': supplier.status || supplier.Status || 'Active',
            'Last Purchase': supplier.lastPurchaseDate ? new Date(supplier.lastPurchaseDate).toLocaleDateString() : 'N/A'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, `${isInventoryView ? 'Inventory' : 'B2B'}_Suppliers`);
        XLSX.writeFile(wb, `${isInventoryView ? 'Inventory' : 'B2B'}_Suppliers_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const exportAllToPDF = () => {
        if (!filteredSuppliers || filteredSuppliers.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        const headerColor = isInventoryView ? [249, 115, 22] : [59, 130, 246];
        
        doc.setFontSize(22);
        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.text(`${isInventoryView ? 'Inventory' : 'B2B'} Suppliers Report`, pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        
        const tableColumn = ['Supplier', 'Contact', 'Bills', 'Purchases', 'Paid', 'Returns', 'Outstanding', 'Status'];
        const tableRows = filteredSuppliers.map(supplier => [
            supplier.supplierName || supplier.SupplierName || '',
            supplier.contact || supplier.Contact || '',
            supplier.totalBills || supplier.TotalBills || 0,
            `Rs. ${(supplier.totalPurchases || supplier.TotalPurchases || 0).toLocaleString()}`,
            `Rs. ${(supplier.totalPaid || supplier.TotalPaid || 0).toLocaleString()}`,
            `Rs. ${(supplier.totalReturns || supplier.TotalReturns || 0).toLocaleString()}`,
            `Rs. ${(supplier.outstandingBalance || supplier.OutstandingBalance || 0).toLocaleString()}`,
            supplier.status || supplier.Status || 'Active'
        ]);
        
        autoTable(doc, {
            head: [tableColumn], 
            body: tableRows, 
            startY: 40, 
            theme: 'grid',
            headStyles: { fillColor: headerColor, textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: isInventoryView ? [255, 247, 237] : [239, 246, 255] }
        });
        doc.save(`${isInventoryView ? 'Inventory' : 'B2B'}_Suppliers_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    if (viewSupplier) {
        return (
            <SupplierDetailView
                supplier={viewSupplier}
                isInventoryView={isInventoryView}
                themeColors={themeColors}
                onBack={() => setViewSupplier(null)}
                onRefresh={async () => {
                    await loadData();
                    const updatedSupplier = suppliers.find(s => 
                        (s.supplierName || s.SupplierName) === viewSupplier.supplierName
                    );
                    if (updatedSupplier) {
                        handleView(updatedSupplier);
                    }
                }}
                onEdit={() => {
                    handleEditSupplier(viewSupplier);
                    setViewSupplier(null);
                }}
            />
        );
    }

    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-orange-100 via-slate-50 to-amber-100 relative overflow-hidden">
                    
                    {/* Animated background blobs */}
                    <div className={`absolute top-0 left-0 w-96 h-96 ${isInventoryView ? 'bg-orange-300' : 'bg-blue-300'} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none`}></div>
                    <div className={`absolute top-0 right-0 w-96 h-96 ${isInventoryView ? 'bg-amber-200' : 'bg-indigo-200'} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none`}></div>
                    <div className={`absolute -bottom-8 left-20 w-72 h-72 ${isInventoryView ? 'bg-orange-200' : 'bg-blue-200'} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none`}></div>

                    {/* Live Clock - Desktop */}
                    <div className={`absolute top-0 right-0 hidden sm:flex items-center gap-2 ${isInventoryView ? 'text-orange-700' : 'text-blue-700'} font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20`}>
                        <Clock size={16} />
                        <LiveClock format="full" />
                    </div>

                    <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">
                        
                        {/* Header */}
                        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                            <div>
                                <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm">
                                    Supplier <span className={`text-transparent bg-clip-text bg-gradient-to-r ${themeColors.gradient}`}>Management</span>
                                </h1>
                                <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                                    Track supplier purchases, payments, and outstanding balances.
                                </p>
                            </div>
                            {/* Live Clock - Mobile */}
                            <div className="sm:hidden flex items-center gap-2 text-orange-700 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center">
                                <Clock size={16} />
                                <LiveClock format="timeOnly" />
                            </div>
                        </div>

                        {/* Tabs Selector */}
                        <div className="flex items-center gap-3 bg-white/50 backdrop-blur-sm p-1.5 rounded-2xl border border-white w-fit">
                            <button
                                onClick={() => setViewType('inventory')}
                                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                                    viewType === 'inventory' ? themeColors.activeTab : themeColors.inactiveTab
                                }`}
                            >
                                <Store size={18} /> Inventory
                            </button>
                            <button
                                onClick={() => setViewType('b2b')}
                                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                                    viewType === 'b2b' ? themeColors.activeTab : themeColors.inactiveTab
                                }`}
                            >
                                <Building2 size={18} /> B2B
                            </button>
                        </div>

                        {/* Stats Widgets */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-5">
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                <div className={`p-3.5 bg-gradient-to-br ${themeColors.iconBg} text-white rounded-2xl shadow-inner`}><Users size={24} /></div>
                                <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Suppliers</p><p className="text-2xl font-black text-slate-800">{stats.totalSuppliers || 0}</p></div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                <div className="p-3.5 bg-gradient-to-br from-emerald-400 to-teal-500 text-white rounded-2xl shadow-inner"><TrendingUp size={24} /></div>
                                <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Purchases</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalPurchases || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                <div className="p-3.5 bg-gradient-to-br from-blue-400 to-cyan-500 text-white rounded-2xl shadow-inner"><Wallet size={24} /></div>
                                <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalPaid || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                <div className="p-3.5 bg-gradient-to-br from-rose-400 to-pink-500 text-white rounded-2xl shadow-inner"><RotateCcw size={24} /></div>
                                <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Returns</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalReturns || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                            </div>
                            <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                <div className="p-3.5 bg-gradient-to-br from-amber-400 to-orange-500 text-white rounded-2xl shadow-inner"><AlertCircle size={24} /></div>
                                <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalOutstanding || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                            </div>
                        </div>

                        {/* Search & Toolbar */}
                        <div className="flex flex-col xl:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-slate-900/5 border border-white">
                            <div className="relative w-full xl:w-96 flex-1">
                                <Search className={`w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 ${isInventoryView ? 'text-orange-400' : 'text-blue-400'}`} />
                                <input 
                                    type="text" 
                                    placeholder="Search by Supplier Name, Contact, Email or Address..." 
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className={`w-full pl-11 pr-4 py-3.5 bg-white/50 border ${themeColors.lightBorder} rounded-2xl outline-none focus:ring-2 ${isInventoryView ? 'focus:ring-orange-400' : 'focus:ring-blue-400'} text-slate-800 placeholder-slate-400 font-bold transition-all shadow-sm`}
                                />
                            </div>
                            <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                                <div className="flex gap-2 w-full sm:w-auto">
                                    <button onClick={loadData} className={`flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 ${isInventoryView ? 'text-orange-600 hover:text-white hover:border-orange-500 hover:bg-orange-500' : 'text-blue-600 hover:text-white hover:border-blue-500 hover:bg-blue-500'} px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm`}>
                                        <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} /> <span className="sm:hidden">Refresh</span>
                                    </button>
                                    <button onClick={exportAllToPDF} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-rose-500/20">
                                        <FileText size={20} /> <span className="sm:hidden">PDF</span>
                                    </button>
                                    <button onClick={exportToExcel} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-emerald-500/20">
                                        <FileSpreadsheet size={20} /> <span className="sm:hidden">Excel</span>
                                    </button>
                                </div>
                                <button 
                                    onClick={handleCreateSupplier}
                                    className={`w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r ${themeColors.gradient} text-white px-6 py-3.5 rounded-2xl font-black hover:shadow-lg ${themeColors.shadow} transition-all`}
                                >
                                    <Plus size={20} /> Add {isInventoryView ? 'Inventory' : 'B2B'} Supplier
                                </button>
                            </div>
                        </div>

                        {/* Main Data Table */}
                        <div className={`relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br ${isInventoryView ? 'from-orange-400 via-amber-500 to-orange-600' : 'from-blue-400 via-indigo-500 to-blue-600'} shadow-2xl`}>
                            <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                                
                                {/* Desktop Table */}
                                <div className="hidden lg:block overflow-x-auto custom-scrollbar">
                                    <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                                        <thead className={`${isInventoryView ? 'text-orange-700' : 'text-blue-700'} uppercase text-[11px] font-black tracking-[0.15em]`}>
                                            <tr>
                                                <th className="p-3 cursor-pointer hover:bg-white/50 transition-colors rounded-l-xl" onClick={() => handleSort('supplierName')}>
                                                    <div className="flex items-center gap-2">Supplier <SortIcon field="supplierName" /></div>
                                                </th>
                                                <th className="p-3 cursor-pointer hover:bg-white/50 transition-colors" onClick={() => handleSort('contact')}>
                                                    <div className="flex items-center gap-2">Contact <SortIcon field="contact" /></div>
                                                </th>
                                                <th className="p-3 text-right cursor-pointer hover:bg-white/50 transition-colors" onClick={() => handleSort('totalPurchases')}>
                                                    <div className="flex items-center justify-end gap-2">Purchases <SortIcon field="totalPurchases" /></div>
                                                </th>
                                                <th className="p-3 text-right cursor-pointer hover:bg-white/50 transition-colors" onClick={() => handleSort('totalPaid')}>
                                                    <div className="flex items-center justify-end gap-2">Paid <SortIcon field="totalPaid" /></div>
                                                </th>
                                                <th className="p-3 text-right cursor-pointer hover:bg-white/50 transition-colors" onClick={() => handleSort('totalReturns')}>
                                                    <div className="flex items-center justify-end gap-2">Returns <SortIcon field="totalReturns" /></div>
                                                </th>
                                                <th className="p-3 text-right cursor-pointer hover:bg-white/50 transition-colors" onClick={() => handleSort('outstandingBalance')}>
                                                    <div className="flex items-center justify-end gap-2">Outstanding <SortIcon field="outstandingBalance" /></div>
                                                </th>
                                                <th className="p-3 text-center">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {currentSuppliers.length === 0 ? (
                                                <tr>
                                                    <td colSpan="7" className="p-20 text-center">
                                                        <div className="inline-block p-8 rounded-full bg-slate-50 text-slate-300">
                                                            <Truck size={80} />
                                                        </div>
                                                        <p className="text-black font-bold tracking-widest uppercase text-sm mt-4">No suppliers found</p>
                                                    </td>
                                                </tr>
                                            ) : (
                                                currentSuppliers.map((supplier, idx) => {
                                                    const name = supplier.supplierName || supplier.SupplierName || 'Unknown';
                                                    const contact = supplier.contact || supplier.Contact || 'N/A';
                                                    const address = supplier.address || supplier.Address || '';
                                                    const totalBills = supplier.totalBills || supplier.TotalBills || 0;
                                                    const totalPurchases = supplier.totalPurchases || supplier.TotalPurchases || 0;
                                                    const totalPaid = supplier.totalPaid || supplier.TotalPaid || 0;
                                                    const totalReturns = supplier.totalReturns || supplier.TotalReturns || 0;
                                                    const outstandingBalance = supplier.outstandingBalance || supplier.OutstandingBalance || 0;
                                                    
                                                    return (
                                                        <tr key={supplier.id || supplier.Id || idx} className={`bg-white ${themeColors.tableHover} shadow-sm border border-slate-100 transition-all duration-300`}>
                                                            <td className="p-3 rounded-l-2xl">
                                                                <div className="flex items-center gap-3">
                                                                    <div className={`h-10 w-10 rounded-xl bg-gradient-to-tr ${themeColors.iconBg} flex items-center justify-center text-white font-black shadow-md shrink-0`}>
                                                                        <Truck size={18} />
                                                                    </div>
                                                                    <div>
                                                                        <button 
                                                                            onClick={() => handleView(supplier)}
                                                                            className={`block text-sm font-extrabold text-black ${isInventoryView ? 'hover:text-orange-600' : 'hover:text-blue-600'} hover:underline transition-colors text-left`}
                                                                        >
                                                                            {name}
                                                                        </button>
                                                                        {address && <span className="block text-xs text-slate-500 truncate max-w-[180px]">{address}</span>}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="p-3">
                                                                <div className="flex items-center gap-1.5 text-sm text-slate-700">
                                                                    <Phone size={14} className={isInventoryView ? 'text-orange-500' : 'text-blue-500'} />
                                                                    <span>{contact}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className="text-sm font-bold text-slate-800">Rs. {totalPurchases.toLocaleString('en-IN')}</div>
                                                                <div className="text-[10px] text-slate-400">{totalBills} bills</div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className="text-sm font-bold text-emerald-600">Rs. {totalPaid.toLocaleString('en-IN')}</div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className="text-sm font-bold text-rose-500">Rs. {totalReturns.toLocaleString('en-IN')}</div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className={`text-sm font-bold ${outstandingBalance > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
                                                                    Rs. {outstandingBalance.toLocaleString('en-IN')}
                                                                </div>
                                                            </td>
                                                            <td className="p-3 rounded-r-2xl text-center">
                                                                <div className="flex justify-center gap-1.5">
                                                                    <button 
                                                                        onClick={() => handleView(supplier)} 
                                                                        title="View Supplier" 
                                                                        className={`p-2 bg-slate-50 text-slate-600 rounded-lg hover:bg-slate-600 hover:text-white transition-colors`}
                                                                    >
                                                                        <Eye className="w-4 h-4"/>
                                                                    </button>
                                                                    <button 
                                                                        onClick={() => handleEditSupplier(supplier)} 
                                                                        title="Edit Supplier" 
                                                                        className="p-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-600 hover:text-white transition-colors"
                                                                    >
                                                                        <Edit className="w-4 h-4"/>
                                                                    </button>
                                                                    <button 
                                                                        onClick={() => handleDeleteSupplier(supplier)} 
                                                                        title="Delete Supplier" 
                                                                        className="p-2 bg-rose-50 text-rose-500 rounded-lg hover:bg-rose-600 hover:text-white transition-colors"
                                                                    >
                                                                        <Trash2 className="w-4 h-4"/>
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Mobile Card Layout */}
                                <div className="lg:hidden p-4 space-y-4">
                                    {currentSuppliers.length === 0 ? (
                                        <div className="p-20 text-center">
                                            <Truck size={80} className="mx-auto text-slate-300 mb-4" />
                                            <p className="text-black font-bold">No suppliers found</p>
                                        </div>
                                    ) : (
                                        currentSuppliers.map((supplier, idx) => {
                                            const name = supplier.supplierName || supplier.SupplierName || 'Unknown';
                                            const contact = supplier.contact || supplier.Contact || 'N/A';
                                            const address = supplier.address || supplier.Address || '';
                                            const totalBills = supplier.totalBills || supplier.TotalBills || 0;
                                            const totalPurchases = supplier.totalPurchases || supplier.TotalPurchases || 0;
                                            const totalPaid = supplier.totalPaid || supplier.TotalPaid || 0;
                                            const totalReturns = supplier.totalReturns || supplier.TotalReturns || 0;
                                            const outstandingBalance = supplier.outstandingBalance || supplier.OutstandingBalance || 0;
                                            
                                            return (
                                                <div key={supplier.id || supplier.Id || idx} className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-lg space-y-4">
                                                    <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
                                                        <div className={`h-12 w-12 rounded-xl bg-gradient-to-tr ${themeColors.iconBg} flex items-center justify-center text-white shadow-lg shrink-0`}>
                                                            <Truck size={24} />
                                                        </div>
                                                        <div className="flex-1">
                                                            <button 
                                                                onClick={() => handleView(supplier)}
                                                                className={`font-extrabold text-slate-800 text-base ${isInventoryView ? 'hover:text-orange-600' : 'hover:text-blue-600'} hover:underline text-left`}
                                                            >
                                                                {name}
                                                            </button>
                                                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                                                <Phone size={12} /> {contact}
                                                            </p>
                                                        </div>
                                                        <div className="flex gap-1">
                                                            <button onClick={() => handleEditSupplier(supplier)} className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                                                                <Edit size={16} />
                                                            </button>
                                                            <button onClick={() => handleDeleteSupplier(supplier)} className="p-2 bg-rose-50 text-rose-500 rounded-lg">
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                    {address && (
                                                        <p className="text-xs text-slate-400 flex items-start gap-1">
                                                            <MapPin size={12} className="shrink-0 mt-0.5" /> {address}
                                                        </p>
                                                    )}
                                                    <div className="grid grid-cols-3 gap-2 text-sm bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                        <div className="space-y-1">
                                                            <p className="text-[9px] uppercase font-black text-slate-400">Purchases</p>
                                                            <p className="font-black text-slate-800">Rs. {totalPurchases.toLocaleString('en-IN')}</p>
                                                            <p className="text-[9px] text-slate-400">{totalBills} bills</p>
                                                        </div>
                                                        <div className="space-y-1 text-center border-x border-slate-200">
                                                            <p className="text-[9px] uppercase font-black text-slate-400">Paid</p>
                                                            <p className="font-black text-emerald-600">Rs. {totalPaid.toLocaleString('en-IN')}</p>
                                                        </div>
                                                        <div className="space-y-1 text-right">
                                                            <p className="text-[9px] uppercase font-black text-slate-400">Returns</p>
                                                            <p className="font-black text-rose-500">Rs. {totalReturns.toLocaleString('en-IN')}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex justify-between items-center pt-2 border-t border-slate-50">
                                                        <div className={`text-sm font-bold ${outstandingBalance > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                                                            Outstanding: Rs. {outstandingBalance.toLocaleString('en-IN')}
                                                        </div>
                                                        <button 
                                                            onClick={() => handleView(supplier)} 
                                                            className={`flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r ${themeColors.gradient} text-white rounded-xl text-sm font-bold`}
                                                        >
                                                            <Eye size={16} /> View
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className={`flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t ${themeColors.lightBorder} bg-white/50 gap-4`}>
                                        <span className="text-sm text-slate-500 font-medium">
                                            Showing <span className={`font-bold ${themeColors.textColor}`}>{indexOfFirstItem + 1}</span> to <span className={`font-bold ${themeColors.textColor}`}>{Math.min(indexOfLastItem, sortedSuppliers.length)}</span> of <span className={`font-bold ${themeColors.textColor}`}>{sortedSuppliers.length}</span> entries
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <button onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1} className={`p-2 rounded-xl border border-slate-200 text-slate-600 ${themeColors.tableHover} disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all`}>
                                                <ChevronLeft size={20} />
                                            </button>
                                            <div className="hidden sm:flex gap-1">
                                                {Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                                    <button key={number} onClick={() => handlePageChange(number)} className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${currentPage === number ? `bg-gradient-to-tr ${themeColors.gradient} text-white shadow-md ${themeColors.shadow}` : `text-slate-600 ${themeColors.tableHover}`}`}>
                                                        {number}
                                                    </button>
                                                ))}
                                            </div>
                                            <span className={`sm:hidden text-sm font-bold ${themeColors.textColor} px-2`}>Page {currentPage} / {totalPages}</span>
                                            <button onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages} className={`p-2 rounded-xl border border-slate-200 text-slate-600 ${themeColors.tableHover} disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all`}>
                                                <ChevronRight size={20} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Supplier Form Modal */}
            <SupplierFormModal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                onSave={handleSaveSupplier}
                supplier={editingSupplier}
                isInventoryView={isInventoryView}
                themeColors={themeColors}
            />
        </div>
    );
};

// ==========================================
// SUPPLIER DETAIL VIEW COMPONENT
// ==========================================
const SupplierDetailView = ({ supplier, isInventoryView, themeColors, onBack, onRefresh, onEdit }) => {
    const [purchaseSearchQuery, setPurchaseSearchQuery] = useState('');
    const [purchaseSortField, setPurchaseSortField] = useState('billDate');
    const [purchaseSortDirection, setPurchaseSortDirection] = useState('desc');
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState('purchases');
    
    // New state for returns search
    const [returnSearchQuery, setReturnSearchQuery] = useState('');

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await onRefresh();
        setIsRefreshing(false);
    };

    const handlePurchaseSort = (field) => {
        if (purchaseSortField === field) {
            setPurchaseSortDirection(purchaseSortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setPurchaseSortField(field);
            setPurchaseSortDirection('asc');
        }
    };

    const PurchaseSortIcon = ({ field }) => {
        if (purchaseSortField !== field) return null;
        return purchaseSortDirection === 'asc' 
            ? <ChevronUp size={14} className={isInventoryView ? 'text-orange-500' : 'text-blue-500'} /> 
            : <ChevronDown size={14} className={isInventoryView ? 'text-orange-500' : 'text-blue-500'} />;
    };

    const bills = Array.isArray(supplier.bills) ? supplier.bills : [];
    
    const filteredPurchases = useMemo(() => {
        const query = purchaseSearchQuery.toLowerCase().trim();
        return bills.filter(bill => 
            (bill.billNo || '').toLowerCase().includes(query) ||
            (bill.paymentStatus || '').toLowerCase().includes(query)
        );
    }, [bills, purchaseSearchQuery]);

    const sortedPurchases = [...filteredPurchases].sort((a, b) => {
        let aVal = a[purchaseSortField];
        let bVal = b[purchaseSortField];
        
        if (purchaseSortField === 'billDate' || purchaseSortField === 'dueDate') {
            aVal = aVal ? new Date(aVal).getTime() : 0;
            bVal = bVal ? new Date(bVal).getTime() : 0;
        } else if (purchaseSortField === 'totalAmount' || purchaseSortField === 'paidAmount' || purchaseSortField === 'returns' || purchaseSortField === 'adjustedRemaining') {
            aVal = aVal || 0;
            bVal = bVal || 0;
        } else {
            aVal = aVal || '';
            bVal = bVal || '';
        }
        
        if (typeof aVal === 'string') {
            return purchaseSortDirection === 'asc' 
                ? aVal.localeCompare(bVal)
                : bVal.localeCompare(aVal);
        }
        
        return purchaseSortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    const getPurchaseStatusBadge = (status) => {
        const statusLower = (status || '').toLowerCase();
        if (statusLower === 'paid') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
        if (statusLower === 'partial') return 'bg-amber-100 text-amber-700 border-amber-200';
        if (statusLower === 'overdue') return 'bg-rose-100 text-rose-700 border-rose-200';
        return 'bg-slate-100 text-slate-700 border-slate-200';
    };

    const formatCurrency = (amount) => {
        const num = Number(amount) || 0;
        if (num >= 10000000) return `Rs. ${(num / 10000000).toFixed(2)} Cr`;
        if (num >= 100000) return `Rs. ${(num / 100000).toFixed(2)} L`;
        return `Rs. ${num.toLocaleString('en-IN')}`;
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return 'Invalid Date';
            return date.toLocaleDateString('en-GB');
        } catch {
            return 'Invalid Date';
        }
    };

    const returnsList = Array.isArray(supplier.returnsList) ? supplier.returnsList : [];
    
    // Filter returns
    const filteredReturns = useMemo(() => {
        const query = returnSearchQuery.toLowerCase().trim();
        return returnsList.filter(ret => 
            (ret.returnNo || '').toLowerCase().includes(query) ||
            (ret.billNo || '').toLowerCase().includes(query) ||
            (ret.reason || '').toLowerCase().includes(query)
        );
    }, [returnsList, returnSearchQuery]);

    // Export functions for detail view
    const exportPurchasesToExcel = () => {
        if (sortedPurchases.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = sortedPurchases.map(bill => ({
            'Bill No': bill.billNo || 'N/A',
            'Bill Date': formatDate(bill.billDate),
            'Due Date': formatDate(bill.dueDate),
            'Total Amount': bill.totalAmount || 0,
            'Paid Amount': bill.paidAmount || 0,
            'Returns': bill.returns || 0,
            'Adjusted Due': bill.adjustedRemaining || 0,
            'Status': bill.paymentStatus || 'Pending'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Purchase History');
        XLSX.writeFile(wb, `${supplier.supplierName}_Purchases_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const exportPurchasesToPDF = () => {
        if (sortedPurchases.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        const headerColor = isInventoryView ? [249, 115, 22] : [59, 130, 246];
        
        doc.setFontSize(18);
        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.text(`${supplier.supplierName} - Purchase History`, pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        
        const tableColumn = ['Bill No', 'Date', 'Due Date', 'Amount', 'Paid', 'Returns', 'Due', 'Status'];
        const tableRows = sortedPurchases.map(bill => [
            bill.billNo || 'N/A',
            formatDate(bill.billDate),
            formatDate(bill.dueDate),
            `Rs. ${(bill.totalAmount || 0).toLocaleString()}`,
            `Rs. ${(bill.paidAmount || 0).toLocaleString()}`,
            `Rs. ${(bill.returns || 0).toLocaleString()}`,
            `Rs. ${(bill.adjustedRemaining || 0).toLocaleString()}`,
            bill.paymentStatus || 'Pending'
        ]);
        
        autoTable(doc, {
            head: [tableColumn], 
            body: tableRows, 
            startY: 40, 
            theme: 'grid',
            headStyles: { fillColor: headerColor, textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: isInventoryView ? [255, 247, 237] : [239, 246, 255] }
        });
        doc.save(`${supplier.supplierName}_Purchases_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    // New export functions for returns
    const exportReturnsToExcel = () => {
        if (filteredReturns.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredReturns.map(ret => ({
            'Return No': ret.returnNo || 'N/A',
            'Bill No': ret.billNo || 'N/A',
            'Date': formatDate(ret.returnDate),
            'Reason': ret.reason || '',
            'Amount': ret.totalRefundAmount || 0
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Return History');
        XLSX.writeFile(wb, `${supplier.supplierName}_Returns_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const exportReturnsToPDF = () => {
        if (filteredReturns.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        const headerColor = isInventoryView ? [249, 115, 22] : [59, 130, 246];
        
        doc.setFontSize(18);
        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.text(`${supplier.supplierName} - Return History`, pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        
        const tableColumn = ['Return No', 'Bill No', 'Date', 'Reason', 'Amount'];
        const tableRows = filteredReturns.map(ret => [
            ret.returnNo || 'N/A',
            ret.billNo || 'N/A',
            formatDate(ret.returnDate),
            ret.reason || '',
            `Rs. ${(ret.totalRefundAmount || 0).toLocaleString()}`
        ]);
        
        autoTable(doc, {
            head: [tableColumn], 
            body: tableRows, 
            startY: 40, 
            theme: 'grid',
            headStyles: { fillColor: headerColor, textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: isInventoryView ? [255, 247, 237] : [239, 246, 255] }
        });
        doc.save(`${supplier.supplierName}_Returns_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                <div className={`min-h-full py-8 px-4 sm:px-6 lg:px-8 bg-gradient-to-br ${isInventoryView ? 'from-orange-50 via-white to-amber-50' : 'from-blue-50 via-white to-indigo-50'} relative overflow-hidden`}>
                    
                    {/* Animated background blobs */}
                    <div className={`absolute top-0 left-0 w-96 h-96 ${isInventoryView ? 'bg-orange-200' : 'bg-blue-200'} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none`}></div>
                    <div className={`absolute top-0 right-0 w-96 h-96 ${isInventoryView ? 'bg-amber-200' : 'bg-indigo-200'} rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none`}></div>
                    <div className={`absolute -bottom-8 left-20 w-72 h-72 ${isInventoryView ? 'bg-orange-300' : 'bg-blue-300'} rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-4000 pointer-events-none`}></div>

                    <div className="max-w-7xl mx-auto relative z-10 space-y-6 animate-fade-in-up">
                        
                        {/* Back Button & Actions */}
                        <div className="flex justify-between items-center">
                            <button 
                                onClick={onBack}
                                className={`flex items-center gap-2 px-4 py-2.5 bg-white/80 backdrop-blur-sm border ${themeColors.lightBorder} ${themeColors.textColor} font-bold rounded-xl hover:bg-white shadow-sm transition-all`}
                            >
                                <ArrowLeft size={18} /> Back to Supplier List
                            </button>
                            <div className="flex gap-2">
                                <button 
                                    onClick={onEdit}
                                    className={`p-2.5 bg-white/80 backdrop-blur-sm border ${themeColors.lightBorder} text-indigo-600 rounded-xl hover:bg-white transition-all shadow-sm`}
                                    title="Edit Supplier"
                                >
                                    <Edit size={18} />
                                </button>
                                <button 
                                    onClick={handleRefresh}
                                    className={`p-2.5 bg-white/80 backdrop-blur-sm border ${themeColors.lightBorder} ${isInventoryView ? 'text-orange-600' : 'text-blue-600'} rounded-xl hover:bg-white transition-all shadow-sm`}
                                    title="Refresh"
                                >
                                    <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                                </button>
                            </div>
                        </div>

                        {/* Supplier Profile Header Card */}
                        <div className={`bg-gradient-to-r ${themeColors.gradient} rounded-[2.5rem] p-6 sm:p-8 shadow-xl ${themeColors.shadow}`}>
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                <div className="flex items-center gap-5">
                                    <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white shadow-lg">
                                        <Truck size={40} className="sm:w-12 sm:h-12" />
                                    </div>
                                    <div>
                                        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">{supplier.supplierName || 'Unknown'}</h1>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
                                            <span className="flex items-center gap-1.5 text-white/90 text-sm"><Phone size={14} /> {supplier.contact || 'N/A'}</span>
                                            {supplier.email && <span className="flex items-center gap-1.5 text-white/90 text-sm"><Mail size={14} /> {supplier.email}</span>}
                                            {(supplier.city || supplier.address) && (
                                                <span className="flex items-center gap-1.5 text-white/90 text-sm">
                                                    <MapPin size={14} /> {supplier.city || supplier.address}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className={`text-xs uppercase tracking-wider px-4 py-2 rounded-full font-black border backdrop-blur-sm ${(supplier.outstandingBalance || 0) > 0 ? 'bg-amber-500/20 text-amber-100 border-amber-400/30' : 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30'}`}>
                                        {(supplier.outstandingBalance || 0) > 0 ? 'Outstanding Due' : 'All Settled'}
                                    </span>
                                    <span className={`text-xs uppercase tracking-wider px-4 py-2 rounded-full font-black border backdrop-blur-sm ${supplier.status === 'Active' ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30' : 'bg-slate-500/20 text-slate-100 border-slate-400/30'}`}>
                                        {supplier.status || 'Active'}
                                    </span>
                                </div>
                            </div>
                            
                            {/* Additional Info */}
                            {(supplier.company || supplier.address || supplier.taxNumber) && (
                                <div className="mt-6 pt-5 border-t border-white/20 grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    {supplier.company && (
                                        <div className="flex items-start gap-3">
                                            <Building2 size={18} className="text-white/70 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-white/70 text-xs uppercase tracking-wider">Company</p>
                                                <p className="text-white font-medium">{supplier.company}</p>
                                            </div>
                                        </div>
                                    )}
                                    {supplier.address && (
                                        <div className="flex items-start gap-3">
                                            <MapPin size={18} className="text-white/70 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-white/70 text-xs uppercase tracking-wider">Address</p>
                                                <p className="text-white font-medium text-sm">{supplier.address}</p>
                                            </div>
                                        </div>
                                    )}
                                    {supplier.taxNumber && (
                                        <div className="flex items-start gap-3">
                                            <BadgeCheck size={18} className="text-white/70 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-white/70 text-xs uppercase tracking-wider">Tax Number</p>
                                                <p className="text-white font-medium">{supplier.taxNumber}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Financial Stats Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-slate-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className={`p-2.5 bg-gradient-to-br ${themeColors.iconBg} rounded-xl text-white shadow-md`}>
                                        <Receipt size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Bills</span>
                                </div>
                                <p className="text-2xl font-black text-slate-800">{supplier.totalBills || 0}</p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-emerald-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl text-white shadow-md">
                                        <TrendingUp size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Purchases</span>
                                </div>
                                <p className="text-xl font-black text-emerald-600">{formatCurrency(supplier.totalPurchases || 0)}</p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-blue-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl text-white shadow-md">
                                        <Wallet size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</span>
                                </div>
                                <p className="text-xl font-black text-blue-600">{formatCurrency(supplier.totalPaid || 0)}</p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-rose-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-rose-500 to-pink-500 rounded-xl text-white shadow-md">
                                        <RotateCcw size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Returns</span>
                                </div>
                                <p className="text-xl font-black text-rose-500">{formatCurrency(supplier.totalReturns || 0)}</p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-amber-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl text-white shadow-md">
                                        <AlertCircle size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding</span>
                                </div>
                                <p className={`text-xl font-black ${(supplier.outstandingBalance || 0) > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                                    {formatCurrency(supplier.outstandingBalance || 0)}
                                </p>
                            </div>
                        </div>

                        {/* Transaction Summary Bar */}
                        <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 border border-slate-100 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-6">
                                <div className="flex items-center gap-2">
                                    <Calendar size={18} className={isInventoryView ? 'text-orange-500' : 'text-blue-500'} />
                                    <span className="text-sm text-slate-600">Last Purchase:</span>
                                    <span className="font-bold text-slate-800">
                                        {supplier.lastPurchaseDate ? formatDate(supplier.lastPurchaseDate) : 'No purchases'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <User size={18} className={isInventoryView ? 'text-orange-500' : 'text-blue-500'} />
                                    <span className="text-sm text-slate-600">Member Since:</span>
                                    <span className="font-bold text-slate-800">
                                        {supplier.createdAt ? formatDate(supplier.createdAt) : 'N/A'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
                            <button
                                onClick={() => setActiveTab('purchases')}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                                    activeTab === 'purchases'
                                        ? `bg-white ${themeColors.textColor} shadow-sm`
                                        : 'text-slate-500 hover:text-slate-700'
                                }`}
                            >
                                <Receipt size={16} /> Purchase Bills ({bills.length})
                            </button>
                            <button
                                onClick={() => setActiveTab('returns')}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                                    activeTab === 'returns'
                                        ? `bg-white ${themeColors.textColor} shadow-sm`
                                        : 'text-slate-500 hover:text-slate-700'
                                }`}
                            >
                                <RotateCcw size={16} /> Returns ({returnsList.length})
                            </button>
                        </div>

                        {/* Purchases Table */}
                        {activeTab === 'purchases' && (
                            <div className="space-y-4">
                                {/* Search bar and export buttons */}
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                                        <Receipt size={20} className={isInventoryView ? 'text-orange-600' : 'text-blue-600'} />
                                        Purchase History
                                    </h3>
                                    <div className="flex gap-2 w-full sm:w-auto">
                                        <div className="relative flex-1 sm:w-64">
                                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input 
                                                type="text" 
                                                placeholder="Search bills..." 
                                                value={purchaseSearchQuery}
                                                onChange={(e) => setPurchaseSearchQuery(e.target.value)}
                                                className={`w-full pl-9 pr-4 py-2.5 bg-white border ${themeColors.lightBorder} rounded-xl outline-none focus:ring-2 ${isInventoryView ? 'focus:ring-orange-400' : 'focus:ring-blue-400'} text-sm shadow-sm`}
                                            />
                                        </div>
                                        <button 
                                            onClick={exportPurchasesToPDF}
                                            className="p-2.5 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 rounded-xl transition-all shadow-sm"
                                            title="Export PDF"
                                        >
                                            <FileText size={18} />
                                        </button>
                                        <button 
                                            onClick={exportPurchasesToExcel}
                                            className="p-2.5 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 rounded-xl transition-all shadow-sm"
                                            title="Export Excel"
                                        >
                                            <FileSpreadsheet size={18} />
                                        </button>
                                    </div>
                                </div>

                                {/* Purchases Data Table */}
                                <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs border-separate border-spacing-y-2 px-6 py-4">
                                            <thead>
                                                <tr className="text-slate-400 font-bold uppercase tracking-wider">
                                                    <th className="pb-2 cursor-pointer" onClick={() => handlePurchaseSort('billNo')}>
                                                        <div className="flex items-center gap-1">Bill # <PurchaseSortIcon field="billNo" /></div>
                                                    </th>
                                                    <th className="pb-2 cursor-pointer" onClick={() => handlePurchaseSort('billDate')}>
                                                        <div className="flex items-center gap-1">Date <PurchaseSortIcon field="billDate" /></div>
                                                    </th>
                                                    <th className="pb-2 cursor-pointer" onClick={() => handlePurchaseSort('dueDate')}>
                                                        <div className="flex items-center gap-1">Due Date <PurchaseSortIcon field="dueDate" /></div>
                                                    </th>
                                                    <th className="pb-2 text-right cursor-pointer" onClick={() => handlePurchaseSort('totalAmount')}>
                                                        <div className="flex items-center justify-end gap-1">Amount <PurchaseSortIcon field="totalAmount" /></div>
                                                    </th>
                                                    <th className="pb-2 text-right cursor-pointer" onClick={() => handlePurchaseSort('paidAmount')}>
                                                        <div className="flex items-center justify-end gap-1">Paid <PurchaseSortIcon field="paidAmount" /></div>
                                                    </th>
                                                    <th className="pb-2 text-right cursor-pointer" onClick={() => handlePurchaseSort('returns')}>
                                                        <div className="flex items-center justify-end gap-1">Returns <PurchaseSortIcon field="returns" /></div>
                                                    </th>
                                                    <th className="pb-2 text-right cursor-pointer" onClick={() => handlePurchaseSort('adjustedRemaining')}>
                                                        <div className="flex items-center justify-end gap-1">Due <PurchaseSortIcon field="adjustedRemaining" /></div>
                                                    </th>
                                                    <th className="pb-2 text-center">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {sortedPurchases.map((bill, idx) => (
                                                    <tr key={idx} className="bg-slate-50 hover:bg-slate-100/70 transition-colors">
                                                        <td className="p-3 rounded-l-xl font-mono font-bold">{bill.billNo}</td>
                                                        <td className="p-3">{formatDate(bill.billDate)}</td>
                                                        <td className="p-3">{formatDate(bill.dueDate)}</td>
                                                        <td className="p-3 text-right font-semibold">Rs. {Number(bill.totalAmount).toLocaleString()}</td>
                                                        <td className="p-3 text-right font-semibold text-emerald-600">Rs. {Number(bill.paidAmount).toLocaleString()}</td>
                                                        <td className="p-3 text-right font-semibold text-rose-500">Rs. {Number(bill.returns).toLocaleString()}</td>
                                                        <td className="p-3 text-right font-bold text-amber-600">Rs. {Number(bill.adjustedRemaining).toLocaleString()}</td>
                                                        <td className="p-3 rounded-r-xl text-center">
                                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getPurchaseStatusBadge(bill.paymentStatus)}`}>
                                                                {bill.paymentStatus}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Returns Table */}
                        {activeTab === 'returns' && (
                            <div className="space-y-4">
                                {/* Search bar and export buttons */}
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                                        <RotateCcw size={20} className={isInventoryView ? 'text-orange-600' : 'text-blue-600'} />
                                        Return History
                                    </h3>
                                    <div className="flex gap-2 w-full sm:w-auto">
                                        <div className="relative flex-1 sm:w-64">
                                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input 
                                                type="text" 
                                                placeholder="Search returns..." 
                                                value={returnSearchQuery}
                                                onChange={(e) => setReturnSearchQuery(e.target.value)}
                                                className={`w-full pl-9 pr-4 py-2.5 bg-white border ${themeColors.lightBorder} rounded-xl outline-none focus:ring-2 ${isInventoryView ? 'focus:ring-orange-400' : 'focus:ring-blue-400'} text-sm shadow-sm`}
                                            />
                                        </div>
                                        <button 
                                            onClick={exportReturnsToPDF}
                                            className="p-2.5 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 rounded-xl transition-all shadow-sm"
                                            title="Export PDF"
                                        >
                                            <FileText size={18} />
                                        </button>
                                        <button 
                                            onClick={exportReturnsToExcel}
                                            className="p-2.5 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 rounded-xl transition-all shadow-sm"
                                            title="Export Excel"
                                        >
                                            <FileSpreadsheet size={18} />
                                        </button>
                                    </div>
                                </div>

                                {/* Returns Data Table */}
                                <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs border-separate border-spacing-y-2 px-6 py-4">
                                            <thead>
                                                <tr className="text-slate-400 font-bold uppercase tracking-wider">
                                                    <th className="pb-2">Return No</th>
                                                    <th className="pb-2">Bill No</th>
                                                    <th className="pb-2">Date</th>
                                                    <th className="pb-2">Reason</th>
                                                    <th className="pb-2 text-right">Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredReturns.map((ret, idx) => (
                                                    <tr key={idx} className="bg-slate-50 hover:bg-rose-50/30 transition-colors">
                                                        <td className="p-3 rounded-l-xl font-mono font-bold">{ret.returnNo}</td>
                                                        <td className="p-3 font-mono">{ret.billNo}</td>
                                                        <td className="p-3">{formatDate(ret.returnDate)}</td>
                                                        <td className="p-3 max-w-xs truncate">{ret.reason || '-'}</td>
                                                        <td className="p-3 text-right font-bold text-rose-600 rounded-r-xl">Rs. {Number(ret.totalRefundAmount).toLocaleString()}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SupplierManagement;
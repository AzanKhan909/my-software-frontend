// src/components/B2BSaleInvoice/B2BSalesDashboard.jsx
import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
    RefreshCw, FileText, FileSpreadsheet, Plus, 
    Edit, Trash2, ChevronUp, ChevronDown, X,
    Calendar, User, Receipt, Eye, Download, Search,
    Clock, ShoppingBag, DollarSign, AlertCircle,
    ChevronLeft, ChevronRight, Copy, CheckCircle, Save,
    RotateCcw, Settings
} from 'lucide-react';
import { 
    getDashboardStats, getAllInvoices, getInvoiceById,
    createInvoice, updateInvoice, deleteInvoice,
    getPayments, addPayment, deletePayment
} from '../../services/B2BSaleInvoiceService';
import { getAllReturns } from '../../services/B2BSaleReturnService';
import B2BInvoiceForm from './B2BInvoiceForm';
import B2BSaleSettings from './B2BSaleSettings';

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

const B2BSalesDashboard = () => {
    const [showSettings, setShowSettings] = useState(false);
    const [stats, setStats] = useState({
        totalInvoices: 0,
        totalReceived: 0,
        totalRemaining: 0,
        currentDateTime: new Date().toISOString()
    });
    const [invoices, setInvoices] = useState([]);
    const [returns, setReturns] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showInvoiceForm, setShowInvoiceForm] = useState(false);
    const [editingInvoice, setEditingInvoice] = useState(null);
    const [viewInvoice, setViewInvoice] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    
    const [payments, setPayments] = useState([]);
    const [newPayment, setNewPayment] = useState({ amount: '', remarks: '', paymentAccountId: '', paymentAccountDisplay: '' });
    const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [availablePaymentAccounts, setAvailablePaymentAccounts] = useState([]);

    const [sortField, setSortField] = useState('Id');
    const [sortDirection, setSortDirection] = useState('desc');
    
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    useEffect(() => {
        loadData();
        const timer = setInterval(() => {
            setStats(prev => ({ ...prev, currentDateTime: new Date().toISOString() }));
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        setCurrentPage(1);
    }, [invoices.length, searchQuery]);

    // Load accounts when viewing invoice for payment
    useEffect(() => {
        if (viewInvoice) {
            import('../../services/FinancialService').then(({ getAccounts, getBankAccounts }) => {
                Promise.all([
                    getAccounts(),
                    getBankAccounts()
                ]).then(([accRes, bankRes]) => {
                    const accounts = accRes.data?.data || [];
                    const banks = bankRes.data?.data || [];
                    const usedBankCodes = banks.map(b => b.NominalCode || b.nominalCode);
                    const available = accounts.filter(acc => !usedBankCodes.includes(acc.Code || acc.code));
                    setAvailablePaymentAccounts(available);
                }).catch(() => {});
            });
        }
    }, [viewInvoice]);

    // Enrich view invoice with account names
    useEffect(() => {
        if (viewInvoice?.Items?.length > 0) {
            import('../../services/FinancialService').then(({ getAccounts }) => {
                getAccounts().then(res => {
                    if (res.data?.success) {
                        const accounts = res.data.data || [];
                        const enrichedInvoice = { ...viewInvoice };
                        
                        enrichedInvoice.Items = viewInvoice.Items.map(item => {
                            const revenueAcc = accounts.find(a => 
                                (a.Code || a.code) == (item.AccountId || item.accountId)
                            );
                            const taxAcc = accounts.find(a => 
                                (a.Code || a.code) == (item.TaxAccountId || item.taxAccountId)
                            );
                            const discAcc = accounts.find(a => 
                                (a.Code || a.code) == (item.DiscountAccountId || item.discountAccountId)
                            );

                            return {
                                ...item,
                                AccountName: revenueAcc ? (revenueAcc.Name || revenueAcc.name) : '',
                                TaxAccountName: taxAcc ? (taxAcc.Name || taxAcc.name) : '',
                                DiscountAccountName: discAcc ? (discAcc.Name || discAcc.name) : ''
                            };
                        });

                        setViewInvoice(enrichedInvoice);
                    }
                }).catch(() => {});
            });
        }
    }, [viewInvoice?.Id]);

    const loadData = async () => {
        setIsRefreshing(true);
        setLoading(true);
        try {
            const [statsData, invoicesData, returnsData] = await Promise.all([
                getDashboardStats(),
                getAllInvoices(),
                getAllReturns().catch(() => [])
            ]);
            setStats(statsData);
            setInvoices(Array.isArray(invoicesData) ? invoicesData : []);
            setReturns(Array.isArray(returnsData) ? returnsData : []);
        } catch (error) {
            console.error('Error loading data:', error);
            setInvoices([]);
            setReturns([]);
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    };

    const getReturnInfo = (invoiceNumber) => {
        const invoiceReturns = returns.filter(r => r.InvoiceNumber === invoiceNumber);
        if (invoiceReturns.length === 0) return null;
        
        const totalReturned = invoiceReturns.reduce((sum, r) => sum + (r.GrossReturnAmount || 0), 0);
        return {
            count: invoiceReturns.length,
            totalAmount: totalReturned
        };
    };

    const getAdjustedAmounts = (invoice) => {
        const returnInfo = getReturnInfo(invoice.InvoiceNumber);
        const returnAmount = returnInfo?.totalAmount || 0;
        const originalGross = invoice.GrossAmount || 0;
        const totalPaid = invoice.AdvancePayment || 0;
        
        const balanceDue = Math.max(0, originalGross - returnAmount - totalPaid);
        
        return {
            grossAmount: originalGross,
            remainingBalance: balanceDue,
            returnAmount: returnAmount
        };
    };

    const calculatedStats = useMemo(() => {
        let totalReceived = 0;
        let totalRemaining = 0;
        
        invoices.forEach(inv => {
            const adjusted = getAdjustedAmounts(inv);
            totalReceived += (inv.AdvancePayment || 0);
            totalRemaining += adjusted.remainingBalance;
        });
        
        return {
            totalInvoices: invoices.length,
            totalReceived,
            totalRemaining,
            currentDateTime: stats.currentDateTime
        };
    }, [invoices, stats.currentDateTime]);

    const filteredInvoices = useMemo(() => {
        const query = searchQuery.toLowerCase();
        return invoices.filter(inv => 
            (inv.InvoiceNumber || '').toLowerCase().includes(query) ||
            (inv.CustomerName || '').toLowerCase().includes(query) ||
            (inv.Status || '').toLowerCase().includes(query) ||
            (inv.PhoneNumber || '').includes(query)
        );
    }, [invoices, searchQuery]);

    const sortedInvoices = [...filteredInvoices].sort((a, b) => {
        let aVal = a[sortField];
        let bVal = b[sortField];
        
        if (sortField === 'InvoiceDate' || sortField === 'DueDate') {
            aVal = aVal ? new Date(aVal).getTime() : 0;
            bVal = bVal ? new Date(bVal).getTime() : 0;
        }
        
        if (typeof aVal === 'string') {
            return sortDirection === 'asc' 
                ? (aVal || '').localeCompare(bVal || '')
                : (bVal || '').localeCompare(aVal || '');
        }
        
        aVal = aVal || 0;
        bVal = bVal || 0;
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    const totalPages = Math.ceil(sortedInvoices.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentInvoices = sortedInvoices.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => setCurrentPage(pageNumber);
    const handleCreateNew = () => { setEditingInvoice(null); setShowInvoiceForm(true); };

    const handleEdit = async (invoice) => {
        setLoading(true);
        try {
            const fullInvoice = await getInvoiceById(invoice.Id);
            const formattedInvoice = {
                id: fullInvoice.id || fullInvoice.Id,
                invoiceNumber: fullInvoice.invoiceNumber || fullInvoice.InvoiceNumber,
                invoiceDate: fullInvoice.invoiceDate || fullInvoice.InvoiceDate,
                dueDate: fullInvoice.dueDate || fullInvoice.DueDate,
                customerName: fullInvoice.customerName || fullInvoice.CustomerName,
                phoneNumber: fullInvoice.phoneNumber || fullInvoice.PhoneNumber,
                reference: fullInvoice.reference || fullInvoice.Reference || '',
                advancePayment: fullInvoice.advancePayment || fullInvoice.AdvancePayment || 0,
                items: (fullInvoice.items || fullInvoice.Items || []).map(item => ({
                    id: item.id || item.Id,
                    description: item.description || item.Description || '',
                    quantity: item.quantity || item.Quantity || 0,
                    unitPrice: item.unitPrice || item.UnitPrice || 0,
                    discountAmount: item.discountAmount || item.DiscountAmount || 0,
                    taxPercent: item.taxPercent || item.TaxPercent || 0,
                    taxAmount: item.taxAmount || item.TaxAmount || 0,
                    totalAmount: item.totalAmount || item.TotalAmount || 0
                }))
            };
            setEditingInvoice(formattedInvoice);
            setShowInvoiceForm(true);
        } catch (error) {
            console.error('Error fetching invoice for edit:', error);
            alert('Error loading invoice details');
        } finally {
            setLoading(false);
        }
    };

    const handleViewWithPayments = async (invoice) => {
        setLoading(true);
        try {
            const fullInvoice = await getInvoiceById(invoice.Id);
            setViewInvoice(fullInvoice);
            
            setPaymentLoading(true);
            const paymentsData = await getPayments(invoice.Id);
            setPayments(paymentsData || []);
        } catch (error) {
            console.error('Error fetching invoice details:', error);
            alert('Error loading invoice details');
        } finally {
            setLoading(false);
            setPaymentLoading(false);
        }
    };

    const handleView = (invoice) => {
        handleViewWithPayments(invoice);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this invoice? This action cannot be undone.')) return;
        try {
            await deleteInvoice(id);
            await loadData();
        } catch (error) {
            alert('Error deleting invoice');
        }
    };

    const handleSaveInvoice = async (invoiceData) => {
        try {
            if (editingInvoice?.id) {
                await updateInvoice(editingInvoice.id, invoiceData);
            } else {
                await createInvoice(invoiceData);
            }
            setShowInvoiceForm(false);
            setEditingInvoice(null);
            await loadData();
        } catch (error) {
            console.error('Error saving invoice:', error);
            alert('Error saving invoice: ' + (error.response?.data?.message || error.message));
        }
    };

    const handleAddPayment = async (e) => {
        e.preventDefault();
        const amount = parseFloat(newPayment.amount);
        
        if (!amount || amount <= 0) {
            alert('Please enter a valid amount');
            return;
        }
        
        if (!newPayment.paymentAccountId) {
            alert('Please select a valid Bank/Cash account code.');
            return;
        }
        
        const adjustedRemaining = getAdjustedAmounts(viewInvoice).remainingBalance;
        
        if (amount > adjustedRemaining) {
            alert('Payment amount cannot exceed adjusted remaining balance');
            return;
        }
        
        setIsSubmittingPayment(true);
        try {
            const response = await addPayment(viewInvoice.Id || viewInvoice.id, {
                amount: amount,
                remarks: newPayment.remarks || 'Manual Payment',
                paymentAccountId: parseInt(newPayment.paymentAccountId)
            });
            
            setViewInvoice(prev => ({
                ...prev,
                AdvancePayment: response.invoice.advancePayment || response.invoice.AdvancePayment,
                RemainingBalance: response.invoice.remainingBalance || response.invoice.RemainingBalance,
                Status: response.invoice.status || response.invoice.Status
            }));
            
            const updatedPayments = await getPayments(viewInvoice.Id || viewInvoice.id);
            setPayments(updatedPayments);
            
            setNewPayment({ amount: '', remarks: '', paymentAccountId: '', paymentAccountDisplay: '' });
            await loadData();
        } catch (error) {
            console.error('Error adding payment:', error);
            alert('Error adding payment: ' + (error.response?.data?.message || error.message));
        } finally {
            setIsSubmittingPayment(false);
        }
    };
const handleDeletePayment = async (paymentId) => {
    if (!window.confirm("Are you sure you want to delete this payment? This will reverse the journal entry.")) {
        return;
    }
    
    try {
        const response = await deletePayment(paymentId);
        
        if (response.success || response.message) {
            // Update view invoice with the returned invoice data
            if (response.invoice) {
                setViewInvoice(response.invoice);
            }
            
            // Reload payments
            const updatedPayments = await getPayments(viewInvoice.Id || viewInvoice.id);
            setPayments(updatedPayments);
            
            // Refresh main data
            await loadData();
            
            alert("Payment deleted successfully!");
        }
    } catch (error) {
        console.error('Error deleting payment:', error);
        alert(`Error: ${error.response?.data?.message || 'Failed to delete payment'}`);
    }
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
            ? <ChevronUp size={14} className="text-lime-600" /> 
            : <ChevronDown size={14} className="text-lime-600" />;
    };

    const getStatusBadge = (status) => {
        const statusLower = (status || 'pending').toLowerCase();
        if (statusLower === 'paid') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
        if (statusLower === 'overdue') return 'bg-rose-100 text-rose-700 border-rose-200';
        if (statusLower === 'partial') return 'bg-amber-100 text-amber-700 border-amber-200';
        return 'bg-slate-100 text-slate-700 border-slate-200';
    };

    const exportToExcel = () => {
        if (!filteredInvoices || filteredInvoices.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredInvoices.map(inv => {
            const adjusted = getAdjustedAmounts(inv);
            const returnInfo = getReturnInfo(inv.InvoiceNumber);
            return {
                'Invoice #': inv.InvoiceNumber || '',
                'Date': inv.InvoiceDate ? new Date(inv.InvoiceDate).toLocaleDateString() : '',
                'Due Date': inv.DueDate ? new Date(inv.DueDate).toLocaleDateString() : '',
                'Customer': inv.CustomerName || '',
                'Phone': inv.PhoneNumber || '',
                'Items': inv.Items?.length || 0,
                'Gross': adjusted.grossAmount || 0,
                'Returns': returnInfo?.totalAmount || 0,
                'Advance': inv.AdvancePayment || 0,
                'Balance': adjusted.remainingBalance || 0,
                'Status': inv.Status || 'Pending'
            };
        });
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'B2B Invoices');
        XLSX.writeFile(wb, `B2B_Invoices_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const exportAllToPDF = () => {
        if (!filteredInvoices || filteredInvoices.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(22);
        doc.setTextColor(132, 204, 22);
        doc.text('B2B Sales Invoices Report', pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        const tableColumn = ['Invoice #', 'Date', 'Customer', 'Phone', 'Items', 'Gross', 'Returns', 'Advance', 'Balance', 'Status'];
        const tableRows = filteredInvoices.map(inv => {
            const adjusted = getAdjustedAmounts(inv);
            const returnInfo = getReturnInfo(inv.InvoiceNumber);
            return [
                inv.InvoiceNumber || '',
                inv.InvoiceDate ? new Date(inv.InvoiceDate).toLocaleDateString() : '',
                inv.CustomerName || '',
                inv.PhoneNumber || '',
                inv.Items?.length || 0,
                `Rs. ${(adjusted.grossAmount || 0).toLocaleString()}`,
                returnInfo ? `Rs. ${returnInfo.totalAmount.toLocaleString()}` : '-',
                `Rs. ${(inv.AdvancePayment || 0).toLocaleString()}`,
                `Rs. ${(adjusted.remainingBalance || 0).toLocaleString()}`,
                inv.Status || 'Pending'
            ];
        });
        autoTable(doc, {
            head: [tableColumn], body: tableRows, startY: 40, theme: 'grid',
            headStyles: { fillColor: [132, 204, 22], textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [240, 253, 244] }
        });
        doc.save(`B2B_Invoices_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    const downloadSinglePDF = (invoice) => {
        const doc = new jsPDF();
        const adjusted = getAdjustedAmounts(invoice);
        const returnInfo = getReturnInfo(invoice.InvoiceNumber);
        
        doc.setFontSize(24);
        doc.setTextColor(132, 204, 22);
        doc.setFont("helvetica", "bold");
        doc.text("INVOICE", 14, 22);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.text("B2B Sales Record", 14, 28);
        doc.setTextColor(150, 150, 150);
        doc.text("Invoice No", 140, 20);
        doc.setFontSize(14);
        doc.setTextColor(30, 41, 59);
        doc.setFont("helvetica", "bold");
        doc.text(invoice.InvoiceNumber || '-', 140, 26);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.text(`Status: ${invoice.Status || 'Pending'}`, 140, 32);

        doc.setDrawColor(190, 242, 100);
        doc.setLineWidth(0.5);
        doc.line(14, 38, 196, 38);
        
        doc.setFontSize(10);
        doc.setTextColor(132, 204, 22);
        doc.setFont("helvetica", "bold");
        doc.text("CUSTOMER DETAILS", 14, 48);
        doc.setFontSize(12);
        doc.setTextColor(30, 41, 59);
        doc.text(invoice.CustomerName || '-', 14, 55);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.text(invoice.PhoneNumber || '-', 14, 61);
        if (invoice.Reference) doc.text(`Ref: ${invoice.Reference}`, 14, 67);
        
        doc.setFontSize(10);
        doc.setTextColor(132, 204, 22);
        doc.setFont("helvetica", "bold");
        doc.text("DATES", 140, 48);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.setFont("helvetica", "normal");
        doc.text(`Invoice Date: ${new Date(invoice.InvoiceDate).toLocaleDateString()}`, 140, 55);
        doc.text(`Due Date: ${new Date(invoice.DueDate).toLocaleDateString()}`, 140, 61);
        
        const tableData = (invoice.Items || []).map(item => [
            item.Description || '-', item.Quantity || 0,
            `Rs. ${(item.UnitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
            `Rs. ${(item.DiscountAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
            `${item.TaxPercent || 0}%`,
            `Rs. ${(item.TotalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
        ]);
        
        autoTable(doc, {
            startY: 75, head: [['Description', 'Qty', 'Unit Price', 'Discount', 'Tax %', 'Total']], body: tableData, theme: 'grid',
            headStyles: { fillColor: [132, 204, 22], textColor: [255, 255, 255], fontStyle: 'bold' },
            styles: { fontSize: 8, textColor: [50, 50, 50], cellPadding: 2 },
            alternateRowStyles: { fillColor: [240, 253, 244] },
            columnStyles: { 1: { halign: 'center' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'center' }, 5: { halign: 'right', fontStyle: 'bold' } }
        });
        
        let currentY = doc.lastAutoTable.finalY || 75;
        
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("Net Amount", 140, currentY + 10);
        doc.setTextColor(30, 41, 59);
        doc.text(`Rs. ${(invoice.NetAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY + 10, { align: 'right' });
        
        doc.setTextColor(100, 100, 100);
        doc.text("Total Tax", 140, currentY + 16);
        doc.setTextColor(30, 41, 59);
        doc.text(`Rs. ${(invoice.TotalTax || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY + 16, { align: 'right' });

        doc.setTextColor(100, 100, 100);
        doc.text("Gross Amount", 140, currentY + 22);
        doc.setTextColor(30, 41, 59);
        doc.setFont("helvetica", "bold");
        doc.text(`Rs. ${(adjusted.grossAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY + 22, { align: 'right' });
        
        currentY += 30;
        
        if (returnInfo) {
            doc.setFont("helvetica", "normal");
            doc.setTextColor(100, 100, 100);
            doc.text("Returns (Credit)", 140, currentY);
            doc.setTextColor(220, 38, 38);
            doc.setFont("helvetica", "bold");
            doc.text(`- Rs. ${returnInfo.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY, { align: 'right' });
            currentY += 8;
        }

        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 100, 100);
        doc.text("Total Paid", 140, currentY);
        doc.setTextColor(16, 185, 129);
        doc.setFont("helvetica", "bold");
        doc.text(`- Rs. ${(invoice.AdvancePayment || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY, { align: 'right' });
        currentY += 4;
        doc.setDrawColor(190, 242, 100);
        doc.line(140, currentY, 196, currentY);
        currentY += 8;
        doc.setFontSize(12);
        doc.setTextColor(30, 41, 59);
        doc.text("Balance Due", 140, currentY);
        if (adjusted.remainingBalance > 0) doc.setTextColor(220, 38, 38);
        else doc.setTextColor(16, 185, 129);
        doc.text(`Rs. ${(adjusted.remainingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY, { align: 'right' });

        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.setFont("helvetica", "normal");
        doc.text("Thank you for your business. • Generated by POS System", 105, 280, { align: 'center' });
        doc.save(`${invoice.InvoiceNumber}_Invoice.pdf`);
    };

    const handleCopyInvoiceNo = (text) => {
        navigator.clipboard.writeText(text);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                {showInvoiceForm ? (
                    <B2BInvoiceForm
                        invoice={editingInvoice}
                        onSave={handleSaveInvoice}
                        onClose={() => { setShowInvoiceForm(false); setEditingInvoice(null); }}
                    />
                ) : (
                    <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-lime-100 via-slate-50 to-green-100 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-96 h-96 bg-lime-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
                        <div className="absolute top-0 right-0 w-96 h-96 bg-green-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
                        <div className="absolute -bottom-8 left-20 w-72 h-72 bg-lime-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

                        <div className="absolute top-0 right-0 hidden sm:flex items-center gap-2 text-lime-700 font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20">
                            <Clock size={16} />
                            <LiveClock format="full" />
                        </div>

                        <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">
                            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                                <div>
                                    <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm">
                                        B2B <span className="text-transparent bg-clip-text bg-gradient-to-r from-lime-500 to-green-600">Sales</span>
                                    </h1>
                                    <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                                        Manage B2B invoices, track payments, and monitor outstanding balances.
                                    </p>
                                </div>
                                <div className="sm:hidden flex items-center gap-2 text-lime-700 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center">
                                    <Clock size={16} />
                                    <LiveClock format="timeOnly" />
                                </div>
                            </div>

                            {/* Stats Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-lime-400 to-green-500 text-white rounded-2xl shadow-inner"><Receipt size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Invoices</p><p className="text-2xl font-black text-slate-800">{calculatedStats.totalInvoices || 0}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-emerald-400 to-teal-500 text-white rounded-2xl shadow-inner"><DollarSign size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Amount Received</p><p className="text-2xl font-black text-slate-800">Rs. {(calculatedStats.totalReceived || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-amber-400 to-orange-500 text-white rounded-2xl shadow-inner"><AlertCircle size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Remaining Balance</p><p className="text-2xl font-black text-slate-800">Rs. {(calculatedStats.totalRemaining || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                                </div>
                            </div>

                            {/* Search and Action Buttons */}
                            <div className="flex flex-col xl:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-lime-900/5 border border-white">
                                <div className="relative w-full xl:w-96 flex-1">
                                    <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-lime-500" />
                                    <input 
                                        type="text" 
                                        placeholder="Search by Invoice #, Customer, Phone, or Status..." 
                                        value={searchQuery} 
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-11 pr-4 py-3.5 bg-white/50 border border-lime-100 rounded-2xl outline-none focus:ring-2 focus:ring-lime-400 text-slate-800 placeholder-slate-400 font-bold transition-all shadow-sm" 
                                    />
                                </div>
                                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                                    <div className="flex gap-2 w-full sm:w-auto">
                                        <button onClick={loadData} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-lime-600 hover:text-white hover:border-lime-500 hover:bg-lime-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-lime-500/20">
                                            <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} /> <span className="sm:hidden">Refresh</span>
                                        </button>
                                        <button onClick={() => setShowSettings(true)} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-lime-600 hover:text-white hover:border-lime-500 hover:bg-lime-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-lime-500/20" title="B2B Sale Settings">
                                            <Settings size={20} /> <span className="sm:hidden">Settings</span>
                                        </button>
                                        <button onClick={exportAllToPDF} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-rose-500/20">
                                            <FileText size={20} /> <span className="sm:hidden">PDF</span>
                                        </button>
                                        <button onClick={exportToExcel} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-emerald-500/20">
                                            <FileSpreadsheet size={20} /> <span className="sm:hidden">Excel</span>
                                        </button>
                                    </div>
                                    <button onClick={handleCreateNew} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-lime-500 to-green-500 hover:from-lime-600 hover:to-green-600 text-white px-8 py-3.5 rounded-2xl font-black shadow-lg shadow-lime-500/30 transform hover:-translate-y-1 transition-all duration-300">
                                        <Plus size={22} strokeWidth={2.5} /> Create New Invoice
                                    </button>
                                </div>
                            </div>

                            {/* Table */}
                            <div className="relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br from-lime-400 via-green-500 to-lime-600 shadow-2xl">
                                <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                                    <div className="hidden lg:block overflow-x-auto custom-scrollbar">
                                        <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                                            <thead className="text-lime-700 uppercase text-[11px] font-black tracking-[0.15em]">
                                                <tr>
                                                    <th className="p-3 cursor-pointer hover:bg-lime-500/10 transition-colors" onClick={() => handleSort('InvoiceNumber')}><div className="flex items-center gap-2">Invoice Info <SortIcon field="InvoiceNumber" /></div></th>
                                                    <th className="p-3 cursor-pointer hover:bg-lime-500/10 transition-colors" onClick={() => handleSort('CustomerName')}><div className="flex items-center gap-2">Customer <SortIcon field="CustomerName" /></div></th>
                                                    <th className="p-3 cursor-pointer hover:bg-lime-500/10 transition-colors" onClick={() => handleSort('InvoiceDate')}><div className="flex items-center gap-2">Timeline <SortIcon field="InvoiceDate" /></div></th>
                                                    <th className="p-3 text-center cursor-pointer hover:bg-lime-500/10 transition-colors">Return Info</th>
                                                    <th className="p-3 cursor-pointer hover:bg-lime-500/10 transition-colors" onClick={() => handleSort('Status')}><div className="flex items-center gap-2">Status <SortIcon field="Status" /></div></th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-lime-500/10 transition-colors" onClick={() => handleSort('GrossAmount')}><div className="flex items-center justify-end gap-2">Gross <SortIcon field="GrossAmount" /></div></th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-lime-500/10 transition-colors" onClick={() => handleSort('AdvancePayment')}><div className="flex items-center justify-end gap-2">Paid <SortIcon field="AdvancePayment" /></div></th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-lime-500/10 transition-colors">Balance Due</th>
                                                    <th className="p-3 text-center">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {currentInvoices.length === 0 ? (
                                                    <tr><td colSpan="9" className="p-20 text-center"><div className="inline-block p-8 rounded-full bg-lime-50 text-lime-300"><Receipt size={80} /></div><p className="text-black font-bold tracking-widest uppercase text-sm mt-4">No invoices found</p></td></tr>
                                                ) : (
                                                    currentInvoices.map((invoice) => {
                                                        const returnInfo = getReturnInfo(invoice.InvoiceNumber);
                                                        const adjusted = getAdjustedAmounts(invoice);
                                                        
                                                        return (
                                                            <tr key={invoice.Id} className="group/row bg-white hover:bg-lime-50/40 shadow-sm border border-slate-100 transition-all duration-300">
                                                                <td className="p-3 rounded-l-2xl"><div className="flex items-center gap-3"><div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-lime-600 to-green-400 flex items-center justify-center text-white font-black shadow-md group-hover/row:scale-110 transition-transform shrink-0"><Receipt className="w-5 h-5" /></div><div><span className="block text-xs font-bold text-lime-600 font-mono tracking-tight mb-0.5">#{invoice.InvoiceNumber}</span><span className="block font-extrabold text-black text-xs">{invoice.Items?.length || 0} Items</span></div></div></td>
                                                                <td className="p-3"><div className="space-y-0.5"><div className="flex items-center gap-1.5 font-extrabold text-black text-sm"><User className="w-4 h-4 text-lime-500 shrink-0"/> {invoice.CustomerName}</div><div className="text-xs text-black font-semibold ml-5.5">{invoice.PhoneNumber}</div></div></td>
                                                                <td className="p-3"><div className="text-[11px] font-bold text-black space-y-1"><div className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 shrink-0" /> {new Date(invoice.InvoiceDate).toLocaleDateString('en-GB')}</div><div className="flex items-center gap-1.5 text-lime-600"><Calendar className="w-3.5 h-3.5 shrink-0" /> Due: {new Date(invoice.DueDate).toLocaleDateString('en-GB')}</div></div></td>
                                                                <td className="p-3 text-center">
                                                                    {returnInfo ? (
                                                                        <div className="inline-flex items-center gap-1.5 bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200">
                                                                            <RotateCcw size={12} className="text-orange-500" />
                                                                            <span className="text-xs font-bold text-orange-600">Rs. {returnInfo.totalAmount.toLocaleString()}</span>
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-xs text-slate-400">-</span>
                                                                    )}
                                                                </td>
                                                                <td className="p-3"><span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black inline-block shadow-sm whitespace-nowrap border ${getStatusBadge(invoice.Status)}`}>{invoice.Status || 'Pending'}</span></td>
                                                                <td className="p-3 text-right">
                                                                    <div className="text-sm font-black text-black whitespace-nowrap">
                                                                        Rs. {adjusted.grossAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                    </div>
                                                                </td>
                                                                <td className="p-3 text-right"><div className="text-sm font-black text-emerald-600 whitespace-nowrap">Rs. {(invoice.AdvancePayment || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div></td>
                                                                <td className="p-3 text-right">
                                                                    <div className="flex flex-col items-end">
                                                                        <div className={`text-sm font-black whitespace-nowrap ${(adjusted.remainingBalance > 0) ? 'text-red-500' : 'text-emerald-600'}`}>
                                                                            Rs. {adjusted.remainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                                        </div>
                                                                        {adjusted.returnAmount > 0 && (
                                                                            <div className="text-[10px] text-orange-500">
                                                                                (Returns: -Rs. {adjusted.returnAmount.toLocaleString()})
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                <td className="p-3 rounded-r-2xl text-center"><div className="flex justify-center gap-1.5">
                                                                    <button onClick={() => handleView(invoice)} title="View Invoice" className="p-2 bg-slate-50 text-slate-600 rounded-lg hover:bg-slate-600 hover:text-white transition-colors"><Eye className="w-4 h-4"/></button>
                                                                    <button onClick={() => downloadSinglePDF(invoice)} title="Download PDF" className="p-2 bg-lime-50 text-lime-600 rounded-lg hover:bg-lime-600 hover:text-white transition-colors"><Download className="w-4 h-4"/></button>
                                                                    <button onClick={() => handleEdit(invoice)} title="Edit Invoice" className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-600 hover:text-white transition-colors"><Edit className="w-4 h-4"/></button>
                                                                    <button onClick={() => handleDelete(invoice.Id)} title="Delete Invoice" className="p-2 bg-rose-50 text-rose-500 rounded-lg hover:bg-rose-600 hover:text-white transition-colors"><Trash2 className="w-4 h-4"/></button>
                                                                </div></td>
                                                            </tr>
                                                        );
                                                    })
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mobile View */}
                                    <div className="lg:hidden p-4 space-y-4">
                                        {currentInvoices.length === 0 ? (
                                            <div className="p-20 text-center"><Receipt size={80} className="mx-auto text-lime-300 mb-4" /><p className="text-black font-bold">No invoices found</p></div>
                                        ) : (
                                            currentInvoices.map((invoice) => {
                                                const returnInfo = getReturnInfo(invoice.InvoiceNumber);
                                                const adjusted = getAdjustedAmounts(invoice);
                                                
                                                return (
                                                    <div key={invoice.Id} className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-lg space-y-4">
                                                        <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
                                                            <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-lime-600 to-green-400 flex items-center justify-center text-white shadow-lg shrink-0"><Receipt className="w-6 h-6" /></div>
                                                            <div className="flex-1">
                                                                <span className="block text-xs font-bold text-lime-600 font-mono">#{invoice.InvoiceNumber}</span>
                                                                <h3 className="font-extrabold text-slate-800 text-base">{invoice.CustomerName}</h3>
                                                                <p className="text-xs text-slate-500">{invoice.PhoneNumber}</p>
                                                            </div>
                                                            <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black border ${getStatusBadge(invoice.Status)}`}>{invoice.Status}</span>
                                                        </div>
                                                        {returnInfo && (
                                                            <div className="flex items-center justify-between bg-orange-50 p-2 rounded-xl border border-orange-200">
                                                                <span className="text-xs font-medium text-orange-600 flex items-center gap-1"><RotateCcw size={12} /> Returns</span>
                                                                <span className="text-sm font-bold text-orange-700">Rs. {returnInfo.totalAmount.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        <div className="grid grid-cols-3 gap-2 text-sm bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                            <div className="space-y-1 text-left"><p className="text-[9px] uppercase font-black text-slate-400">Gross</p><p className="font-black text-slate-800">Rs. {adjusted.grossAmount.toLocaleString('en-IN')}</p></div>
                                                            <div className="space-y-1 text-center border-x border-slate-200 px-1"><p className="text-[9px] uppercase font-black text-slate-400">Paid</p><p className="font-black text-emerald-600">Rs. {(invoice.AdvancePayment || 0).toLocaleString('en-IN')}</p></div>
                                                            <div className="space-y-1 text-right"><p className="text-[9px] uppercase font-black text-slate-400">Due</p><p className={`font-black ${adjusted.remainingBalance > 0 ? 'text-red-500' : 'text-emerald-600'}`}>Rs. {adjusted.remainingBalance.toLocaleString('en-IN')}</p></div>
                                                        </div>
                                                        <div className="space-y-2 pt-2 text-xs">
                                                            <div className="flex items-center gap-1.5"><Calendar className="w-4 h-4 text-lime-500"/> {new Date(invoice.InvoiceDate).toLocaleDateString('en-GB')}</div>
                                                            <div className="flex items-center gap-1.5 text-lime-600"><Calendar className="w-4 h-4 text-lime-500"/> Due: {new Date(invoice.DueDate).toLocaleDateString('en-GB')}</div>
                                                            <div className="flex items-center gap-1.5"><ShoppingBag className="w-4 h-4 text-lime-500"/> {invoice.Items?.length || 0} Items</div>
                                                        </div>
                                                        <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-50">
                                                            <button onClick={() => handleView(invoice)} className="flex justify-center p-2.5 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-600 hover:text-white"><Eye className="w-5 h-5"/></button>
                                                            <button onClick={() => downloadSinglePDF(invoice)} className="flex justify-center p-2.5 bg-lime-50 text-lime-600 rounded-xl hover:bg-lime-600 hover:text-white"><Download className="w-5 h-5"/></button>
                                                            <button onClick={() => handleEdit(invoice)} className="flex justify-center p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white"><Edit className="w-5 h-5"/></button>
                                                            <button onClick={() => handleDelete(invoice.Id)} className="flex justify-center p-2.5 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-600 hover:text-white"><Trash2 className="w-5 h-5"/></button>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>

                                    {totalPages > 1 && (
                                        <div className="flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t border-lime-50 bg-white/50 gap-4">
                                            <span className="text-sm text-slate-500 font-medium">Showing <span className="font-bold text-lime-700">{indexOfFirstItem + 1}</span> to <span className="font-bold text-lime-700">{Math.min(indexOfLastItem, sortedInvoices.length)}</span> of <span className="font-bold text-lime-700">{sortedInvoices.length}</span> entries</span>
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1} className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-lime-50 hover:text-lime-600 hover:border-lime-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"><ChevronLeft size={20} /></button>
                                                <div className="hidden sm:flex gap-1">{Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                                    <button key={number} onClick={() => handlePageChange(number)} className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${currentPage === number ? 'bg-gradient-to-tr from-lime-600 to-green-400 text-white shadow-md shadow-lime-500/30' : 'text-slate-600 hover:bg-lime-50 hover:text-lime-600'}`}>{number}</button>
                                                ))}</div>
                                                <span className="sm:hidden text-sm font-bold text-lime-700 px-2">Page {currentPage} / {totalPages}</span>
                                                <button onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages} className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-lime-50 hover:text-lime-600 hover:border-lime-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"><ChevronRight size={20} /></button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* View Invoice Modal */}
            {viewInvoice && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-sm">
                    <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-y-auto custom-scrollbar animate-fade-in-up">
                        <div className="sticky top-0 right-0 p-4 flex justify-between items-center bg-slate-50/90 backdrop-blur border-b border-slate-100 z-10 rounded-t-3xl">
                            <h2 className="text-xl font-black text-slate-800">Invoice Details</h2>
                            <button onClick={() => { setViewInvoice(null); setPayments([]); }} className="p-2 bg-white text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-xl border border-slate-200 transition shadow-sm">
                                <X size={24} />
                            </button>
                        </div>
                        <div className="p-6 sm:p-10 bg-white text-slate-800">
                            <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-lime-500 pb-6 sm:pb-8 mb-6 sm:mb-8 gap-4 sm:gap-0">
                                <div>
                                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">INVOICE</h1>
                                    <p className="text-lime-500 font-bold tracking-widest text-xs sm:text-sm uppercase">B2B Sales Record</p>
                                </div>
                                <div className="sm:text-right flex flex-col items-start sm:items-end">
                                    <p className="font-bold text-slate-500 uppercase text-xs tracking-wider mb-1">Invoice No</p>
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => handleCopyInvoiceNo(viewInvoice.InvoiceNumber || viewInvoice.invoiceNumber)} className="p-1.5 text-slate-400 hover:text-lime-500 hover:bg-lime-50 rounded-lg transition-all">
                                            {isCopied ? <CheckCircle size={18} className="text-emerald-500" /> : <Copy size={18} />}
                                        </button>
                                        <p className="text-xl sm:text-2xl font-black">{viewInvoice.InvoiceNumber || viewInvoice.invoiceNumber}</p>
                                    </div>
                                    <span className={`inline-block text-[10px] uppercase tracking-wider px-3 py-1 rounded-full font-black border mt-2 ${getStatusBadge(viewInvoice.Status || viewInvoice.status)}`}>
                                        Status: {viewInvoice.Status || viewInvoice.status || 'Pending'}
                                    </span>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-12 mb-8 sm:mb-10">
                                <div>
                                    <p className="text-xs font-bold text-lime-500 uppercase tracking-widest mb-2 border-b border-lime-100 pb-1">Customer Details</p>
                                    <h3 className="text-lg sm:text-xl font-bold text-slate-800">{viewInvoice.CustomerName || viewInvoice.customerName}</h3>
                                    <p className="text-slate-500 mt-1 font-medium">{viewInvoice.PhoneNumber || viewInvoice.phoneNumber}</p>
                                    {(viewInvoice.Reference || viewInvoice.reference) && <p className="text-slate-500 text-sm mt-1">Ref: {viewInvoice.Reference || viewInvoice.reference}</p>}
                                </div>
                                <div className="sm:text-right">
                                    <p className="text-xs font-bold text-lime-500 uppercase tracking-widest mb-2 border-b border-lime-100 pb-1">Dates</p>
                                    <div className="flex sm:justify-end gap-6">
                                        <div>
                                            <p className="text-slate-400 text-xs sm:text-sm font-medium">Invoice Date</p>
                                            <p className="font-bold text-sm sm:text-base">{new Date(viewInvoice.InvoiceDate || viewInvoice.invoiceDate).toLocaleDateString()}</p>
                                        </div>
                                        <div>
                                            <p className="text-slate-400 text-xs sm:text-sm font-medium">Due Date</p>
                                            <p className="font-bold text-sm sm:text-base">{new Date(viewInvoice.DueDate || viewInvoice.dueDate).toLocaleDateString()}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="overflow-x-auto custom-scrollbar pb-4 mb-6">
                                <table className="w-full text-left border-collapse min-w-[800px]">
                                    <thead>
                                        <tr className="bg-lime-50 text-lime-700 text-xs uppercase tracking-wider">
                                            <th className="p-3 font-black border-y-2 border-lime-200 rounded-l-lg">Description</th>
                                            <th className="p-3 font-black border-y-2 border-lime-200 text-center">Qty</th>
                                            <th className="p-3 font-black border-y-2 border-lime-200 text-right">Unit Price</th>
                                            <th className="p-3 font-black border-y-2 border-lime-200 text-right">Discount</th>
                                            <th className="p-3 font-black border-y-2 border-lime-200 text-center">Account</th> 
                                            <th className="p-3 font-black border-y-2 border-lime-200 text-right">Tax %</th>
                                            <th className="p-3 font-black border-y-2 border-lime-200 text-right rounded-r-lg">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(viewInvoice.Items || viewInvoice.items || []).map((item, idx) => (
                                            <tr key={idx}>
                                                <td className="p-4 py-4"><p className="font-bold text-slate-800">{item.Description || item.description}</p></td>
                                                <td className="p-4 text-center font-medium">{item.Quantity || item.quantity}</td>
                                                <td className="p-4 text-right font-medium">Rs. {(item.UnitPrice || item.unitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                <td className="p-4 text-right font-medium text-rose-500">Rs. {(item.DiscountAmount || item.discountAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                                <td className="p-4 text-center">
                                                    <div className="flex flex-col gap-1 items-center">
                                                        <span className="bg-lime-50 px-2 py-1 rounded border border-lime-100 text-xs font-mono font-bold text-lime-700 whitespace-nowrap">
                                                            {item.AccountId || item.accountId ? `[${item.AccountId || item.accountId}${item.AccountName ? ` - ${item.AccountName}` : ''}]` : '-'}
                                                        </span>
                                                        {(item.TaxAccountId || item.taxAccountId) && (
                                                            <span className="text-[9px] text-rose-500 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100 whitespace-nowrap">
                                                                Tax: [{item.TaxAccountId || item.taxAccountId}{item.TaxAccountName ? ` - ${item.TaxAccountName}` : ''}]
                                                            </span>
                                                        )}
                                                        {(item.DiscountAccountId || item.discountAccountId) && (
                                                            <span className="text-[9px] text-emerald-500 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100 whitespace-nowrap">
                                                                Disc: [{item.DiscountAccountId || item.discountAccountId}{item.DiscountAccountName ? ` - ${item.DiscountAccountName}` : ''}]
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="p-4 text-right text-slate-500">{item.TaxPercent || item.taxPercent || 0}%</td>
                                                <td className="p-4 text-right font-black text-emerald-600">Rs. {(item.TotalAmount || item.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            </tr>
                                        ))}
                                    </tbody>    
                                </table>
                            </div>

                            {/* Two Column Layout for Summary and Payment Section */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* Left Side - Bill Summary */}
                                <div className="space-y-4">
                                    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
                                        <h4 className="text-sm font-black text-slate-700 uppercase tracking-wider mb-4">Bill Summary</h4>
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-sm">
                                                <span className="text-slate-500">Net Amount:</span>
                                                <span className="text-slate-800 font-medium">Rs. {(viewInvoice.NetAmount || viewInvoice.netAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-slate-500">Total Tax:</span>
                                                <span className="text-slate-800 font-medium">Rs. {(viewInvoice.TotalTax || viewInvoice.totalTax || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                            </div>
                                            <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-200">
                                                <span className="text-lime-700">Gross Amount:</span>
                                                <span className="text-lime-700">Rs. {(() => {
                                                    const adjusted = getAdjustedAmounts(viewInvoice);
                                                    return adjusted.grossAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 });
                                                })()}</span>
                                            </div>
                                            {(() => {
                                                const returnInfo = getReturnInfo(viewInvoice.InvoiceNumber || viewInvoice.invoiceNumber);
                                                if (returnInfo) {
                                                    return (
                                                        <div className="flex justify-between text-sm">
                                                            <span className="text-orange-500">Returns (Credit):</span>
                                                            <span className="text-orange-500 font-medium">- Rs. {returnInfo.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            })()}
                                            <div className="flex justify-between text-sm">
                                                <span className="text-slate-500">Total Paid:</span>
                                                <span className="text-emerald-600 font-medium">Rs. {(viewInvoice.AdvancePayment || viewInvoice.advancePayment || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                            </div>
                                            <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-200">
                                                <span className={(() => {
                                                    const adjusted = getAdjustedAmounts(viewInvoice);
                                                    return adjusted.remainingBalance > 0 ? 'text-amber-600' : 'text-emerald-600';
                                                })()}>Balance Due:</span>
                                                <span className={(() => {
                                                    const adjusted = getAdjustedAmounts(viewInvoice);
                                                    return adjusted.remainingBalance > 0 ? 'text-amber-600' : 'text-emerald-600';
                                                })()}>
                                                    Rs. {(() => {
                                                        const adjusted = getAdjustedAmounts(viewInvoice);
                                                        return adjusted.remainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 });
                                                    })()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Payment History - TABLE FORMAT with Date | Account Code | Remarks | Amount */}
                                    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
                                        <h4 className="text-sm font-black text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                                            Payment History
                                            {paymentLoading && <RefreshCw size={14} className="animate-spin text-lime-500" />}
                                        </h4>
                                        {payments.length === 0 ? (
                                            <p className="text-slate-400 italic text-sm bg-white p-4 rounded-xl border border-slate-100 text-center">No payments recorded yet.</p>
                                        ) : (
                                            <div className="bg-slate-50 rounded-xl overflow-hidden border border-slate-200">
                                                <table className="w-full text-left text-sm">
                                                  


<thead className="bg-slate-200/50 text-slate-600 text-xs">
    <tr>
        <th className="p-3 font-bold">Date</th>
        <th className="p-3 font-bold">Account Code</th>
        <th className="p-3 font-bold">Remarks</th>
        <th className="p-3 font-bold text-right">Amount</th>
        <th className="p-3 font-bold text-center">Action</th>
    </tr>
</thead>
<tbody className="divide-y divide-slate-200">
    {payments.map((payment) => (
        <tr key={payment.Id || payment.id} className="bg-white hover:bg-slate-50">
            <td className="p-3 font-medium text-slate-600">
                {new Date(payment.PaymentDate || payment.paymentDate).toLocaleDateString()}
            </td>
            <td className="p-3 text-slate-500 font-mono">
                {payment.PaymentAccountId || payment.paymentAccountId || '-'}
            </td>
            <td className="p-3 text-slate-500">
                {payment.Remarks || payment.remarks || '-'}
            </td>
            <td className="p-3 text-right font-bold text-emerald-600">
                Rs. {(payment.Amount || payment.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </td>
            <td className="p-3 text-center">
                <button
                    onClick={() => handleDeletePayment(payment.Id || payment.id)}
                    className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                    title="Delete Payment"
                >
                    <X size={16} />
                </button>
            </td>
        </tr>
    ))}
</tbody>

                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Right Side - Record New Payment */}
                                <div>
                                    <div className="bg-gradient-to-br from-lime-50 to-green-50 p-5 rounded-2xl border border-lime-200">
                                        <h4 className="text-sm font-black text-lime-700 uppercase tracking-wider mb-4 flex items-center gap-2">
                                            <Plus size={16} /> Record New Payment
                                        </h4>
                                        
                                        {(() => {
                                            const adjusted = getAdjustedAmounts(viewInvoice);
                                            return adjusted.remainingBalance <= 0 ? (
                                                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
                                                    <CheckCircle size={32} className="text-emerald-500 mx-auto mb-2" />
                                                    <p className="text-emerald-700 font-bold">Fully Settled!</p>
                                                    <p className="text-emerald-600 text-sm">No balance due.</p>
                                                </div>
                                            ) : (
                                                <form onSubmit={handleAddPayment} className="space-y-4">
                                                    {/* Bank Account Selector */}
                                                    <div>
                                                        <label className="block text-xs font-bold text-lime-700 uppercase tracking-wider mb-1.5">
                                                            Bank / Cash Account <span className="text-rose-500">*</span>
                                                        </label>
                                                        <input 
                                                            type="text" 
                                                            list="b2bSalePaymentAccounts"
                                                            placeholder="Type Code or Name..." 
                                                            required
                                                            value={newPayment.paymentAccountDisplay || ''}
                                                            onChange={(e) => {
                                                                const val = e.target.value;
                                                                const match = val.match(/(\d+)/);
                                                                const code = match ? match[1] : '';
                                                                setNewPayment({...newPayment, paymentAccountDisplay: val, paymentAccountId: code});
                                                            }}
                                                            className="w-full p-3 rounded-xl border border-lime-200 outline-none focus:ring-2 focus:ring-lime-400 font-bold text-slate-700 shadow-sm bg-white"
                                                        />
                                                        <datalist id="b2bSalePaymentAccounts">
                                                            {availablePaymentAccounts.map(acc => (
                                                                <option key={acc.Code || acc.code} value={`${acc.Code || acc.code} - ${acc.Name || acc.name}`} />
                                                            ))}
                                                        </datalist>
                                                    </div>

                                                    <div>
                                                        <label className="block text-xs font-bold text-lime-700 uppercase tracking-wider mb-1.5">
                                                            Amount (Rs.) <span className="text-rose-500">*</span>
                                                        </label>
                                                        <div className="relative">
                                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lime-600 font-bold">Rs.</span>
                                                            <input
                                                                type="number"
                                                                value={newPayment.amount}
                                                                onChange={(e) => setNewPayment({ ...newPayment, amount: e.target.value })}
                                                                placeholder="0.00"
                                                                min="0.01"
                                                                max={adjusted.remainingBalance}
                                                                step="0.01"
                                                                required
                                                                className="w-full pl-12 pr-4 py-3 bg-white border border-lime-200 rounded-xl outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-slate-800 font-medium"
                                                            />
                                                        </div>
                                                        <p className="text-xs text-slate-500 mt-1">
                                                            Max: Rs. {adjusted.remainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                        </p>
                                                    </div>
                                                    
                                                    <div>
                                                        <label className="block text-xs font-bold text-lime-700 uppercase tracking-wider mb-1.5">
                                                            Remarks (Optional)
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={newPayment.remarks}
                                                            onChange={(e) => setNewPayment({ ...newPayment, remarks: e.target.value })}
                                                            placeholder="e.g., Bank Transfer, Cash"
                                                            className="w-full px-4 py-3 bg-white border border-lime-200 rounded-xl outline-none focus:ring-2 focus:ring-lime-400 focus:border-lime-400 text-slate-800"
                                                        />
                                                    </div>
                                                    
                                                    <button
                                                        type="submit"
                                                        disabled={isSubmittingPayment}
                                                        className="w-full py-3 bg-gradient-to-r from-lime-500 to-green-500 text-white font-black rounded-xl hover:from-lime-600 hover:to-green-600 shadow-lg shadow-lime-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                                    >
                                                        {isSubmittingPayment ? (
                                                            <>
                                                                <RefreshCw size={18} className="animate-spin" />
                                                                Processing...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Save size={18} />
                                                                Save Payment
                                                            </>
                                                        )}
                                                    </button>
                                                </form>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
       
            {showSettings && <B2BSaleSettings onClose={() => setShowSettings(false)} />}
        </div>
    );
};

export default B2BSalesDashboard;
// src/Components/Purchases/B2BPurchaseManagement.jsx
import React, { useState, useEffect, useMemo } from 'react';

import { Plus, Clock, ShoppingBag, DollarSign, AlertCircle, Search, FileSpreadsheet, FileText, Landmark, X, CheckCircle, RefreshCw, Image as ImageIcon, Copy, Building2, Settings } from 'lucide-react';
import B2BPurchaseSettings from './B2BPurchaseSettings';

import B2BPurchaseList from './B2BPurchaseList';
import B2BPurchaseForm from './B2BPurchaseForm';
import B2BPurchaseReturnDashboard from './B2BPurchaseReturnDashboard';
import Supplier from './Supplier';

// B2B Purchase imports
import { 
    getB2BPurchases,
    deleteB2BPurchase,
    updateB2BPurchase,
    saveB2BPurchase,
    addPaymentToB2BBill,
    deletePaymentFromB2BBill 
} from '../../services/B2BPurchaseService';

// B2B Purchase Returns imports
import { getB2BPurchaseReturns } from '../../services/B2BPurchaseReturnService';

import { getAccounts, getBankAccounts } from '../../services/FinancialService'; 
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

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

// No props needed - component manages its own state
export default function B2BPurchaseManagement({ activeTab: parentActiveTab }) {
  // Internal state management
  const [b2bPurchases, setB2BPurchases] = useState([]);
  const [b2bReturns, setB2BReturns] = useState([]);
  const [accounts, setAccounts] = useState([]); 
  const [bankAccounts, setBankAccounts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showB2BForm, setShowB2BForm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [viewBill, setViewBill] = useState(null); 
  
  const [newPayment, setNewPayment] = useState({ amount: '', remarks: '', paymentAccountId: '', paymentAccountDisplay: '' }); 
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const activeTab = parentActiveTab || 'purchases'; // Default to purchases if no tab provided

  useEffect(() => {
    fetchB2BData(); 
  }, [activeTab]); 

  const fetchB2BData = async () => {
    setIsRefreshing(true);
    try {
      const [b2bRes, b2bReturnsRes] = await Promise.all([
        getB2BPurchases().catch(() => ({ data: [] })),
        getB2BPurchaseReturns().catch(() => ({ data: [] }))
      ]);
      
      setB2BPurchases(b2bRes.data || []);
      setB2BReturns(b2bReturnsRes.data || []);
      
      try {
          const aRes = await getAccounts();
          if (aRes.data && aRes.data.success) {
              setAccounts(aRes.data.data);
          }

          const bRes = await getBankAccounts();
          if (bRes.data && bRes.data.success) {
              setBankAccounts(bRes.data.data);
          }
      } catch(e) { console.error("Failed to load accounts for payments", e); }
      
    } catch (error) {
      console.error("Error fetching B2B data:", error);
    } finally {
      setIsRefreshing(false);
    }
  };
  // ADD THIS: Enrich view bill with account names
  useEffect(() => {
    if (viewBill && viewBill.Items && accounts.length > 0) {
      const enrichedBill = { ...viewBill };
      
      enrichedBill.Items = viewBill.Items.map(item => {
        const expenseAcc = accounts.find(a => 
          (a.Code || a.code) == (item.AccountId || item.accountId)
        );
        return {
          ...item,
          AccountName: expenseAcc ? (expenseAcc.Name || expenseAcc.name) : ''
        };
      });

      setViewBill(enrichedBill);
    }
  }, [viewBill?.BillNo, accounts]);

  const availablePaymentAccounts = useMemo(() => {
    const usedBankCodes = bankAccounts.map(b => b.NominalCode || b.nominalCode);
    return accounts.filter(acc => !usedBankCodes.includes(acc.Code || acc.code));
  }, [accounts, bankAccounts]);

  const filteredPurchases = useMemo(() => {
    const query = searchQuery.toLowerCase();
    const purchases = b2bPurchases || [];
    return purchases.filter(p => 
      (p.BillNo || '').toLowerCase().includes(query) ||
      (p.Supplier || '').toLowerCase().includes(query) ||
      (p.PaymentStatus || '').toLowerCase().includes(query)
    );
  }, [b2bPurchases, searchQuery]);

  const { totalDashboardSpent, totalDashboardRemaining, totalDashboardPaid } = useMemo(() => {
    return filteredPurchases.reduce((acc, p) => ({
      totalDashboardSpent: acc.totalDashboardSpent + (p.TotalAmount || 0),
      totalDashboardRemaining: acc.totalDashboardRemaining + (p.Remaining || 0),
      totalDashboardPaid: acc.totalDashboardPaid + (p.PaidAmount || 0)
    }), { totalDashboardSpent: 0, totalDashboardRemaining: 0, totalDashboardPaid: 0 });
  }, [filteredPurchases]);


const { activeViewBillReturns, activeViewBillRefunded, activeViewBillAdjustedRemaining } = useMemo(() => {
    const returns = viewBill ? ((b2bReturns || []).filter(r => r.BillNo === viewBill.BillNo) || []) : [];
    const refunded = returns.reduce((sum, r) => sum + (r.TotalRefundAmount || 0), 0);
    // Fixed calculation:
    const adjustedRemaining = viewBill ? Math.max(0, ((viewBill.TotalAmount || 0) - (viewBill.PaidAmount || 0) - refunded)) : 0;
    
    return { 
      activeViewBillReturns: returns, 
      activeViewBillRefunded: refunded, 
      activeViewBillAdjustedRemaining: adjustedRemaining 
    };
  }, [viewBill, b2bReturns]);



  const exportToExcel = () => {
    if (filteredPurchases.length === 0) return alert("No data to export!");
    const dataToExport = filteredPurchases.map(p => {
      const bReturns = (b2bReturns || []).filter(r => r.BillNo === p.BillNo) || [];
      const tRefunded = bReturns.reduce((sum, r) => sum + r.TotalRefundAmount, 0);
      const totalDiscount = p.Items?.reduce((sum, item) => sum + (item.DiscountAmount || 0), 0) || 0;
      
      return {
        "Bill No": p.BillNo,
        "Type": 'B2B',
        "Supplier": p.Supplier,
        "Contact": p.Contact,
        "Bill Date": new Date(p.BillDate).toLocaleDateString(),
        "Due Date": new Date(p.DueDate).toLocaleDateString(),
        "Status": p.PaymentStatus,
        "Gross Amount (Rs)": p.TotalAmount,
        "Total Discount (Rs)": totalDiscount,
        "Paid Amount (Rs)": p.PaidAmount,
        "Credit Note (Rs)": tRefunded,
       "Adjusted Due (Rs)": p.TotalAmount - (p.PaidAmount || 0) - tRefunded
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Purchases");
    XLSX.writeFile(workbook, `B2B_Purchases_${new Date().toLocaleDateString()}.xlsx`);
  };

  const exportAllToPDF = () => {
    if (filteredPurchases.length === 0) return alert("No data to export!");
    
    const doc = new jsPDF('landscape');
    const pageWidth = doc.internal.pageSize.getWidth();

    const totalBills = filteredPurchases.length;
    const totalPaid = filteredPurchases.filter(p => p.PaymentStatus === 'Paid').length;
    const totalPending = filteredPurchases.filter(p => p.PaymentStatus !== 'Paid').length;
    const spentStr = `Rs ${totalDashboardSpent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const pendingStr = `Rs ${totalDashboardRemaining.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const paidStr = `Rs ${totalDashboardPaid.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    const now = new Date();
    const dateString = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    const timeString = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(59, 130, 246);
    doc.text('B2B PURCHASE REPORT', pageWidth / 2, 22, { align: 'center' });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated on: ${dateString} at ${timeString}`, pageWidth / 2, 32, { align: 'center' });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(59, 130, 246);
    doc.text("Statistics Summary:", 14, 48);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    
    let startY = 58;
    const lineSpacing = 8;
    doc.text(`• Total Bills: ${totalBills}`, 14, startY);
    doc.text(`• Fully Paid Bills: ${totalPaid}`, 14, startY + lineSpacing);
    doc.text(`• Pending/Partial Bills: ${totalPending}`, 14, startY + lineSpacing * 2);
    doc.text(`• Total Spent: ${spentStr}`, 14, startY + lineSpacing * 3);
    doc.text(`• Total Paid (Bank): ${paidStr}`, 14, startY + lineSpacing * 4);
    doc.text(`• Total Remaining: ${pendingStr}`, 14, startY + lineSpacing * 5);

    const tableData = filteredPurchases.map(p => {
      const bReturns = (b2bReturns || []).filter(r => r.BillNo === p.BillNo) || [];
      const tRefunded = bReturns.reduce((sum, r) => sum + r.TotalRefundAmount, 0);
      const adjustedRemaining = purchase.TotalAmount - (purchase.PaidAmount || 0) - totalRefunded;

      return [
        p.BillNo, 
        p.Supplier, 
        new Date(p.BillDate).toLocaleDateString(),
        p.PaymentStatus, 
        `Rs. ${p.TotalAmount.toLocaleString('en-IN')}`, 
        `Rs. ${adjustedRemaining.toLocaleString('en-IN')}`
      ];
    });

    autoTable(doc, {
      startY: 115,
      head: [['Bill No', 'Supplier', 'Bill Date', 'Status', 'Gross Amount', 'Adjusted Due']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [239, 246, 255] },
      styles: { fontSize: 10, cellPadding: 4, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.2 },
      columnStyles: { 4: { halign: 'right' }, 5: { halign: 'right' } }
    });

    doc.save(`B2B_Purchases_${new Date().toLocaleDateString()}.pdf`);
  };

  const downloadSinglePDF = (purchase) => {
    const doc = new jsPDF();
    const billReturns = (b2bReturns || []).filter(r => r.BillNo === purchase.BillNo) || [];
    const totalRefunded = billReturns.reduce((sum, r) => sum + r.TotalRefundAmount, 0);
    const adjustedRemaining = purchase.Remaining - totalRefunded;

    const headerColor = [59, 130, 246];
    const secondaryColor = [191, 219, 254];

    // Header
    doc.setFontSize(24);
    doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
    doc.setFont("helvetica", "bold");
    doc.text("B2B PURCHASE INVOICE", 14, 22);
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text("Purchase Record", 14, 28);
    doc.setTextColor(150, 150, 150);
    doc.text("Bill No", 140, 20);
    doc.setFontSize(14);
    doc.setTextColor(30, 41, 59); 
    doc.setFont("helvetica", "bold");
    doc.text(purchase.BillNo, 140, 26);
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    
    let statusText = `Status: ${purchase.PaymentStatus}`;
    if (totalRefunded > 0) statusText += ` (Credit Note Applied)`;
    doc.text(statusText, 140, 32);

    doc.setDrawColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.setLineWidth(0.5);
    doc.line(14, 38, 196, 38);
    
    // Supplier Details
    doc.setFontSize(10);
    doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
    doc.setFont("helvetica", "bold");
    doc.text("SUPPLIER DETAILS", 14, 48);
    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.text(purchase.Supplier || '', 14, 55);
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text(purchase.Contact || '', 14, 61);
    if (purchase.Address) doc.text(purchase.Address, 14, 67);
    if (purchase.Reference) doc.text(`Ref: ${purchase.Reference}`, 14, 73);
    
    // Dates
    doc.setFontSize(10);
    doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
    doc.setFont("helvetica", "bold");
    doc.text("DATES", 140, 48);
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text(`Billed On: ${new Date(purchase.BillDate).toLocaleDateString()}`, 140, 55);
    doc.text(`Due By: ${new Date(purchase.DueDate).toLocaleDateString()}`, 140, 61);

    // Calculate totals for PDF
    const pdfNet = purchase.Items?.reduce((sum, item) => sum + ((item.Quantity || 0) * (item.UnitPrice || 0)), 0) || 0;
    const pdfDiscount = purchase.Items?.reduce((sum, item) => sum + (item.DiscountAmount || 0), 0) || 0;
    const pdfAfterDiscount = pdfNet - pdfDiscount;
    const pdfTax = purchase.TotalAmount - pdfAfterDiscount;

    // Table Data with Discount Column
    const tableData = (purchase.Items || []).map(item => {
        const net = (item.Quantity || 0) * (item.UnitPrice || 0);
        const discount = item.DiscountAmount || 0;
        const afterDiscount = net - discount;
        
        return [
            item.Description || '',
            item.Quantity?.toString() || '0',
            `Rs. ${(item.UnitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
            discount > 0 ? `Rs. ${discount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-',
            `Rs. ${afterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
            item.AccountId ? `[${item.AccountId}]` : "-", 
            `${item.TaxRate || 0}%`,
            `Rs. ${(item.Amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
        ];
    });

    autoTable(doc, {
        startY: purchase.Address || purchase.Reference ? 85 : 80,
        head: [['Description', 'Qty', 'Unit Price', 'Discount', 'Net Amt', 'Account', 'Tax%', 'Gross Amt']],
        body: tableData,
        theme: 'grid',
        headStyles: { fillColor: headerColor, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
        styles: { fontSize: 7, textColor: [50, 50, 50], cellPadding: 2 }, 
        alternateRowStyles: { fillColor: [239, 246, 255] },
        columnStyles: { 
            1: { halign: 'center' }, 
            2: { halign: 'right' }, 
            3: { halign: 'right' },
            4: { halign: 'right' }, 
            5: { halign: 'center' }, 
            6: { halign: 'right' }, 
            7: { halign: 'right', fontStyle: 'bold' } 
        }
    });

    let currentY = doc.lastAutoTable.finalY || 85;
    
    // Summary Section
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text("Net Amount", 120, currentY + 10);
    doc.setTextColor(30, 41, 59);
    doc.text(`Rs. ${pdfNet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY + 10, { align: 'right' });
    
    doc.setTextColor(100, 100, 100);
    doc.text("Total Discount", 120, currentY + 16);
    doc.setTextColor(220, 38, 38);
    doc.text(`- Rs. ${pdfDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY + 16, { align: 'right' });
    
    doc.setTextColor(100, 100, 100);
    doc.text("After Discount", 120, currentY + 22);
    doc.setTextColor(30, 41, 59);
    doc.text(`Rs. ${pdfAfterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY + 22, { align: 'right' });
    
    doc.setTextColor(100, 100, 100);
    doc.text("VAT / Tax / GST", 120, currentY + 28);
    doc.setTextColor(30, 41, 59);
    doc.text(`Rs. ${pdfTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY + 28, { align: 'right' });

    doc.setTextColor(100, 100, 100);
    doc.text("Gross Amount", 120, currentY + 34);
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.text(`Rs. ${(purchase.TotalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY + 34, { align: 'right' });
    
    currentY += 42;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text("Paid Amount", 120, currentY);
    doc.setTextColor(16, 185, 129);
    doc.setFont("helvetica", "bold");
    doc.text(`- Rs. ${(purchase.PaidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY, { align: 'right' }); 
    
    if (totalRefunded > 0) {
        currentY += 8;
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 100, 100);
        doc.text("Credit Note (Refund)", 120, currentY);
        doc.setTextColor(220, 38, 38); 
        doc.setFont("helvetica", "bold");
        doc.text(`- Rs. ${totalRefunded.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY, { align: 'right' });
    }

    currentY += 6;
    doc.setDrawColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.line(120, currentY, 196, currentY);
    
    currentY += 8;
    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.text("Balance Due", 120, currentY);
    
    if (adjustedRemaining > 0) doc.setTextColor(220, 38, 38);
    else doc.setTextColor(16, 185, 129);
    
    doc.text(`Rs. ${(adjustedRemaining > 0 ? adjustedRemaining : 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 196, currentY, { align: 'right' });
    
    // Payment History
    if (purchase.Payments && purchase.Payments.length > 0) {
        currentY += 15;
        doc.setFontSize(10);
        doc.setTextColor(headerColor[0], headerColor[1], headerColor[2]);
        doc.setFont("helvetica", "bold");
        doc.text("PAYMENT HISTORY", 14, currentY);

        const paymentBody = purchase.Payments.map(p => [
            new Date(p.PaymentDate).toLocaleDateString(),
            p.PaymentAccountId || '-',
            p.Remarks || '-',
            `Rs. ${(p.Amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
        ]);

        autoTable(doc, {
            startY: currentY + 5,
            head: [['Date', 'Account', 'Remarks', 'Amount']],
            body: paymentBody,
            theme: 'grid',
            headStyles: { fillColor: secondaryColor, textColor: [37, 99, 235], fontStyle: 'bold', fontSize: 8 },
            styles: { fontSize: 7 },
            columnStyles: { 3: { halign: 'right', fontStyle: 'bold', textColor: [16, 185, 129] } }
        });
    }

    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.setFont("helvetica", "normal");
    doc.text("Thank you for your business. • Generated by POS System", 105, 280, { align: 'center' });
    doc.save(`${purchase.BillNo}_B2B_Invoice.pdf`);
  };

  const handleDelete = async (billNo) => {
    if (!window.confirm("Are you sure you want to delete this bill? This will reverse all financial and payment journals associated with it.")) return;
    try {
      await deleteB2BPurchase(billNo);
      fetchB2BData();
    } catch (error) {
      alert("Failed to delete purchase.");
    }
  };

  const handleSaveB2B = async (submitData, billNo, isEditing) => {
    try {
        if (isEditing) {
            await updateB2BPurchase(billNo, submitData);
        } else {
            await saveB2BPurchase(submitData);
        }
        fetchB2BData();
        setShowB2BForm(false);
        setSelectedPurchase(null);
    } catch (error) {
        const errorMessage = error.response?.data?.message || 
                            error.response?.data?.title || 
                            'Failed to save B2B purchase';
        alert(`Error: ${errorMessage}`);
        console.error('B2B Save Error:', error);
    }
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    const payAmt = parseFloat(newPayment.amount);
    if (!payAmt || payAmt <= 0) return alert("Please enter a valid amount.");
    if (!newPayment.paymentAccountId) return alert("Please select a valid Bank/Cash account code.");
    
    if (payAmt > activeViewBillAdjustedRemaining) {
      return alert("Payment amount cannot exceed the adjusted remaining balance!");
    }

    setIsSubmittingPayment(true);
    try {
      const payload = {
          BillNo: viewBill.BillNo,
          Amount: payAmt,
          Remarks: newPayment.remarks,
          PaymentDate: new Date().toISOString(),
          PaymentAccountId: parseInt(newPayment.paymentAccountId)
      };
      
      const res = await addPaymentToB2BBill(viewBill.BillNo, payload);
      
      setViewBill(res.data.purchase);
      fetchB2BData(); 
      setNewPayment({ amount: '', remarks: '', paymentAccountId: '', paymentAccountDisplay: '' });
    } catch (error) {
      alert(`Error: ${error.response?.data?.message || 'Failed to add payment'}`);
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleDeletePayment = async (paymentId) => {
    if (!window.confirm("Are you sure you want to delete this payment? This will reverse the journal entry.")) {
        return;
    }
    
    try {
        const res = await deletePaymentFromB2BBill(viewBill.BillNo, paymentId);
        
        if (res.data.success) {
            setViewBill(res.data.purchase);
            fetchB2BData();
            alert("Payment deleted successfully!");
        }
    } catch (error) {
        alert(`Error: ${error.response?.data?.message || 'Failed to delete payment'}`);
    }
};

  const openInvoiceImage = (base64String) => {
    if (!base64String) return;
    
    try {
        const byteCharacters = atob(base64String);
        
        // Check for PDF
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
        
        // Fallback: try as JPEG
        window.open(`data:image/jpeg;base64,${base64String}`, '_blank');
        
    } catch (e) {
        console.error("Error viewing document:", e);
        try {
            window.open(`data:image/jpeg;base64,${base64String}`, '_blank');
        } catch (err) {
            alert("Unable to open document. The file format may not be supported.");
        }
    }
  };

  const handleCopyBillNo = (text) => {
      navigator.clipboard.writeText(text);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
  };

  const getTotalDiscount = (bill) => {
    if (!bill?.Items) return 0;
    return bill.Items.reduce((sum, item) => sum + (item.DiscountAmount || 0), 0);
  };

  if (showB2BForm) {
    return (
      <B2BPurchaseForm 
        selectedPurchase={selectedPurchase} 
        onSave={handleSaveB2B} 
        onClose={() => { setShowB2BForm(false); setSelectedPurchase(null); }}
      />
    );
  }
  
  return (
    <div className="h-full font-['Inter',sans-serif] flex flex-col">
      <div className="flex-1 overflow-auto">
        {activeTab === 'suppliers' ? (
          <Supplier purchases={b2bPurchases || []} returns={b2bReturns || []} />
        ) : activeTab === 'returns' ? (
          <B2BPurchaseReturnDashboard />
        ) : (
          <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-100 via-slate-50 to-indigo-100">
            {/* Background blobs */}
            <div className="absolute top-0 left-0 w-96 h-96 bg-blue-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
            <div className="absolute -bottom-8 left-20 w-72 h-72 bg-blue-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

            {/* Clock */}
            <div className="absolute top-0 right-0 hidden sm:flex items-center gap-2 font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20 text-blue-700">
              <Clock size={16} />
              <LiveClock format="full" />
            </div>

            <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                <div>
                  <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm">
                    B2B <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-600">Purchase Management</span>
                  </h1>
                  <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                    Manage B2B supplier bills, track expenses, and monitor business purchases.
                  </p>
                </div>

                <div className="sm:hidden flex items-center gap-2 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center text-blue-700">
                  <Clock size={16} />
                  <LiveClock format="timeOnly" />
                </div>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className="p-3.5 text-white rounded-2xl shadow-inner bg-gradient-to-br from-blue-400 to-indigo-500">
                    <ShoppingBag size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Bills</p>
                    <p className="text-2xl font-black text-slate-800">{filteredPurchases.length}</p>
                  </div>
                </div>
                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className="p-3.5 text-white rounded-2xl shadow-inner bg-gradient-to-br from-blue-400 to-cyan-500">
                    <DollarSign size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Spent (Gross)</p>
                    <p className="text-2xl font-black text-slate-800">Rs. {totalDashboardSpent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                  </div>
                </div>
                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className="p-3.5 text-white rounded-2xl shadow-inner bg-gradient-to-br from-indigo-400 to-purple-500">
                    <Landmark size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid (Bank)</p>
                    <p className="text-2xl font-black text-slate-800">Rs. {totalDashboardPaid.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                  </div>
                </div>
                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className="p-3.5 text-white rounded-2xl shadow-inner bg-gradient-to-br from-red-400 to-pink-500">
                    <AlertCircle size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Pending</p>
                    <p className="text-2xl font-black text-slate-800">Rs. {totalDashboardRemaining.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                  </div>
                </div>
              </div>

              {/* Search and Actions Bar */}
              <div className="flex flex-col xl:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-blue-900/5 border border-white">
                <div className="relative w-full xl:w-96 flex-1">
                  <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" />
                  <input 
                    type="text" 
                    placeholder="Search by Bill No, Supplier, or Status..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-11 pr-4 py-3.5 bg-white/50 border border-blue-100 rounded-2xl outline-none focus:ring-2 focus:ring-blue-400 text-slate-800 placeholder-slate-400 font-bold transition-all shadow-sm"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button onClick={fetchB2BData} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-blue-600 hover:text-white hover:border-blue-500 hover:bg-blue-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-blue-500/20" title="Refresh">
                      <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} /> <span className="sm:hidden">Refresh</span>
                    </button>
                    <button onClick={() => setShowSettings(true)} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-blue-600 hover:text-white hover:border-blue-500 hover:bg-blue-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm" title="B2B Purchase Settings">
        <Settings size={20} /> <span className="sm:hidden">Settings</span>
    </button>
                    <button onClick={exportAllToPDF} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-blue-600 hover:text-white hover:border-blue-500 hover:bg-blue-500 hover:shadow-blue-500/20 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm" title="Export as PDF">
                      <FileText size={20} /> <span className="sm:hidden">PDF</span>
                    </button>
                    <button onClick={exportToExcel} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-emerald-500/20" title="Export as Excel">
                      <FileSpreadsheet size={20} /> <span className="sm:hidden">Excel</span>
                    </button>
                  </div>
                  <button 
                    onClick={() => { 
                      setSelectedPurchase(null); 
                      setShowB2BForm(true);
                    }} 
                    className="w-full sm:w-auto flex items-center justify-center gap-2 text-white px-8 py-3.5 rounded-2xl font-black shadow-lg transform hover:-translate-y-1 transition-all duration-300 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 shadow-blue-500/30"
                  >
                    <Plus size={22} strokeWidth={2.5} /> Add New B2B Purchase
                  </button>
                </div>
              </div>

              {/* B2B Purchase List */}
              <B2BPurchaseList 
                purchases={filteredPurchases} 
                returns={b2bReturns || []} 
                onEdit={(purchase) => { 
                  setSelectedPurchase(purchase); 
                  setShowB2BForm(true);
                }} 
                onDelete={handleDelete} 
                onView={(p) => setViewBill(p)}
                onDownload={downloadSinglePDF}
                onViewImage={openInvoiceImage}
              />
            </div>
          </div>
        )}
      </div>

      {/* View Bill Modal */}
      {viewBill && !showB2BForm && activeTab === 'purchases' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-sm">
          <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-y-auto custom-scrollbar animate-fade-in-up">
            
            <div className="sticky top-0 right-0 p-4 flex justify-end bg-slate-50/90 backdrop-blur border-b border-slate-100 z-10 rounded-t-3xl">
              <button onClick={() => setViewBill(null)} className="p-2 bg-white text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-xl border border-slate-200 transition shadow-sm">
                <X size={24} />
              </button>
            </div>

            <div className="p-6 sm:p-10 bg-white text-slate-800">
              <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-blue-500 pb-6 sm:pb-8 mb-6 sm:mb-8 gap-4 sm:gap-0">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                    B2B PURCHASE INVOICE
                  </h1>
                  <div className="flex items-center gap-3 mt-1">
                    <p className="text-blue-500 font-bold tracking-widest text-xs sm:text-sm uppercase">Purchase Record</p>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-100 text-blue-700">
                      B2B
                    </span>
                    
                    {viewBill.InvoicePicture && (
                      <button 
                        onClick={() => openInvoiceImage(viewBill.InvoicePicture)}
                        className="bg-purple-100 text-purple-700 hover:bg-purple-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm border border-purple-200"
                      >
                        <ImageIcon size={14}/> View Attached Receipt
                      </button>
                    )}
                  </div>
                </div>
                <div className="sm:text-right flex flex-col items-start sm:items-end">
                  <p className="font-bold text-slate-500 uppercase text-xs tracking-wider mb-1">Bill No</p>
                  
                  <div className="flex items-center gap-2 group">
                    <button 
                      onClick={() => handleCopyBillNo(viewBill.BillNo)}
                      className="p-1.5 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all focus:outline-none"
                      title="Copy Bill Number"
                    >
                      {isCopied ? <CheckCircle size={18} className="text-emerald-500" /> : <Copy size={18} />}
                    </button>
                    <p className="text-xl sm:text-2xl font-black">{viewBill.BillNo}</p>
                  </div>
                  
                  <div className="flex flex-wrap items-center sm:justify-end gap-2 mt-1 sm:mt-2">
                    <span className={`inline-block text-[10px] uppercase tracking-wider px-3 py-1 rounded-full font-black border
                      ${viewBill.PaymentStatus === 'Paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 
                      viewBill.PaymentStatus === 'Partial' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                      Status: {viewBill.PaymentStatus}
                    </span>

                    {activeViewBillRefunded > 0 && (
                      <span className="inline-block text-[10px] uppercase tracking-wider px-3 py-1 rounded-full font-black border bg-rose-50 text-rose-700 border-rose-200">
                        Credit Note Applied
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-12 mb-8 sm:mb-10">
                <div>
                  <p className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-2 border-b border-blue-100 pb-1">Supplier Details</p>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-800">{viewBill.Supplier}</h3>
                  <p className="text-slate-500 mt-1 font-medium">{viewBill.Contact}</p>
                  {viewBill.Address && <p className="text-slate-500 text-sm mt-1">{viewBill.Address}</p>}
                  {viewBill.Reference && <p className="text-slate-400 text-sm mt-2">Ref: {viewBill.Reference}</p>}
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-2 border-b border-blue-100 pb-1">Dates</p>
                  <div className="flex sm:justify-end gap-6">
                    <div>
                      <p className="text-slate-400 text-xs sm:text-sm font-medium">Billed On</p>
                      <p className="font-bold text-sm sm:text-base">{new Date(viewBill.BillDate).toLocaleDateString()}</p>
                    </div>
                    <div>
                      <p className="text-slate-400 text-xs sm:text-sm font-medium">Due By</p>
                      <p className="font-bold text-sm sm:text-base">{new Date(viewBill.DueDate).toLocaleDateString()}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto custom-scrollbar pb-4 mb-6 sm:mb-10">
                <table className="w-full text-left border-collapse min-w-[850px]">
                  <thead>
                    <tr className="bg-blue-50 text-blue-800 text-xs uppercase tracking-wider">
                      <th className="p-3 font-black border-y-2 border-blue-200 rounded-l-lg">Description</th>
                      <th className="p-3 font-black border-y-2 border-blue-200 text-center">Qty</th>
                      <th className="p-3 font-black border-y-2 border-blue-200 text-right">Unit Price</th>
                      <th className="p-3 font-black border-y-2 border-blue-200 text-right">Discount</th>
                      <th className="p-3 font-black border-y-2 border-blue-200 text-right">Net Amt</th>
                      <th className="p-3 font-black border-y-2 border-blue-200 text-center">Account</th>
                      <th className="p-3 font-black border-y-2 border-blue-200 text-right">VAT / Tax / GST</th>
                      <th className="p-3 font-black border-y-2 border-blue-200 text-right rounded-r-lg">Gross Amt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewBill.Items?.map((item, idx) => {
                      const net = (item.Quantity || 0) * (item.UnitPrice || 0);
                      const discount = item.DiscountAmount || 0;
                      const afterDiscount = net - discount;
                      return (
                        <tr key={idx}>
                          <td className="p-4 py-4">
                            <p className="font-bold text-slate-800">{item.Description}</p>
                            <p className="text-xs text-slate-400 font-mono mt-0.5">Ref: {item.ReferenceNo || 'N/A'}</p>
                          </td>
                          <td className="p-4 text-center font-medium">{item.Quantity}</td>
                          <td className="p-4 text-right font-medium">Rs. {item.UnitPrice?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}</td>
                          <td className="p-4 text-right font-medium text-rose-500">
                            {discount > 0 ? `- Rs. ${discount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                          </td>
                          <td className="p-4 text-right font-bold text-indigo-600">Rs. {afterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td className="p-4 text-center text-sm font-mono text-blue-600 font-bold">
        <span className="bg-blue-50/50 px-2 py-1 rounded border border-blue-100 whitespace-nowrap">
  {item.AccountId ? `[${item.AccountId}${item.AccountName ? ` - ${item.AccountName}` : ''}]` : '-'}
</span>
                          </td>
                          <td className="p-4 text-right text-slate-500">{item.TaxRate || 0}%</td>
                          <td className="p-4 text-right font-black text-emerald-600">Rs. {item.Amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col lg:flex-row justify-between border-t-2 border-blue-100 pt-6 gap-8">
                <div className="flex-1 order-2 lg:order-1 border-t lg:border-t-0 border-slate-100 pt-6 lg:pt-0">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-4">Payment History</h3>
                  {viewBill.Payments && viewBill.Payments.length > 0 ? (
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
  {viewBill.Payments.map((pay, i) => (
    <tr key={i} className="bg-white hover:bg-slate-50">
      <td className="p-3 font-medium text-slate-600">{new Date(pay.PaymentDate).toLocaleDateString()}</td>
      <td className="p-3 text-slate-500 font-mono">{pay.PaymentAccountId}</td>
      <td className="p-3 text-slate-500">{pay.Remarks || '-'}</td>
      <td className="p-3 text-right font-bold text-emerald-600">Rs. {pay.Amount.toLocaleString()}</td>
      <td className="p-3 text-center">
        <button
          onClick={() => handleDeletePayment(pay.Id)}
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
                  ) : (
                    <p className="text-slate-400 italic text-sm bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">No payments recorded yet.</p>
                  )}

                  {activeViewBillAdjustedRemaining > 0 && (
                    <form onSubmit={handleAddPayment} className="mt-8 bg-gradient-to-br from-blue-50 to-indigo-50/30 p-5 rounded-2xl border border-blue-200 shadow-inner">
                      <p className="text-sm font-black text-blue-700 uppercase mb-4 flex items-center gap-2 border-b border-blue-200/50 pb-2">
                        <Plus size={16}/> Record New Payment
                      </p>
                      
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                        <div className="md:col-span-5 relative">
                          <label className="block text-xs font-bold text-blue-900 mb-1">Bank / Cash Account</label>
                          <input 
                            type="text" 
                            list="paymentAccountsList"
                            placeholder="Type Code or Name..." 
                            required
                            value={newPayment.paymentAccountDisplay || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              const match = val.match(/(\d+)/);
                              const code = match ? match[1] : '';
                              setNewPayment({...newPayment, paymentAccountDisplay: val, paymentAccountId: code});
                            }}
                            className="w-full p-3 rounded-xl border border-blue-200 outline-none focus:ring-2 focus:ring-blue-400 font-bold text-slate-700 shadow-sm bg-white"
                          />
                          <datalist id="paymentAccountsList">
                            {availablePaymentAccounts.map(acc => (
                              <option key={acc.Code || acc.code} value={`${acc.Code || acc.code} - ${acc.Name || acc.name}`} />
                            ))}
                          </datalist>
                        </div>

                        <div className="md:col-span-3 relative">
                          <label className="block text-xs font-bold text-blue-900 mb-1">Amount to Pay</label>
                          <span className="absolute left-3 top-10 text-blue-500 font-bold text-sm">Rs.</span>
                          <input 
                            type="number" 
                            placeholder="0.00" 
                            required
                            max={activeViewBillAdjustedRemaining}
                            value={newPayment.amount}
                            onChange={(e) => setNewPayment({...newPayment, amount: e.target.value})}
                            className="w-full pl-10 p-3 rounded-xl border border-blue-200 outline-none focus:ring-2 focus:ring-blue-400 font-black text-slate-800 shadow-sm bg-white"
                          />
                        </div>

                        <div className="md:col-span-4">
                          <label className="block text-xs font-bold text-blue-900 mb-1">Remarks</label>
                          <input 
                            type="text" 
                            placeholder="e.g. Bank Transfer" 
                            value={newPayment.remarks}
                            onChange={(e) => setNewPayment({...newPayment, remarks: e.target.value})}
                            className="w-full p-3 rounded-xl border border-blue-200 outline-none focus:ring-2 focus:ring-blue-400 text-sm shadow-sm bg-white"
                          />
                        </div>

                        <div className="md:col-span-12 flex justify-end mt-2">
                          <button 
                            type="submit" 
                            disabled={isSubmittingPayment}
                            className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white px-8 py-3 rounded-xl font-black transition-all transform hover:-translate-y-0.5 shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 w-full sm:w-auto"
                          >
                            <CheckCircle size={18}/> Save Payment
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>

                <div className="w-full lg:w-80 space-y-3 order-1 lg:order-2 shrink-0 bg-slate-50 p-6 rounded-2xl border border-slate-100 self-start">
                  {(() => {
                    const calculatedNet = viewBill.Items?.reduce((s, i) => s + ((i.Quantity || 0) * (i.UnitPrice || 0)), 0) || 0;
                    const totalDiscount = getTotalDiscount(viewBill);
                    const netAfterDiscount = calculatedNet - totalDiscount;
                    const calculatedTax = viewBill.TotalAmount - netAfterDiscount;
                    return (
                      <>
                        <div className="flex justify-between text-slate-500 font-bold text-sm sm:text-base">
                          <span>Net Amount</span>
                          <span>Rs. {calculatedNet.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between text-slate-500 font-bold text-sm sm:text-base">
                          <span>Total Discount</span>
                          <span className="text-rose-500">- Rs. {totalDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between text-slate-500 font-bold text-sm sm:text-base">
                          <span>After Discount</span>
                          <span className="text-indigo-600">Rs. {netAfterDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between text-slate-500 font-bold text-sm sm:text-base border-b border-slate-200 pb-3">
                          <span>VAT / Tax / GST</span>
                          <span>Rs. {calculatedTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </>
                    );
                  })()}
                  <div className="flex justify-between text-slate-800 font-black text-lg pt-2">
                    <span>Gross Total</span>
                    <span className="text-emerald-600">Rs. {viewBill.TotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  
                  <div className="flex justify-between items-center text-slate-500 font-bold text-sm sm:text-base mt-3">
                    <span>Total Paid</span>
                    <span className="text-emerald-500">- Rs. {viewBill.PaidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>

                  {activeViewBillRefunded > 0 && (
                    <div className="flex justify-between text-rose-500 font-bold text-sm sm:text-base mt-2">
                      <span>Credit Note (Refund)</span>
                      <span>- Rs. {activeViewBillRefunded.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-xl font-black text-slate-800 border-t-2 border-slate-200 pt-4 mt-4">
                    <span>Balance Due</span>
                    <span className={activeViewBillAdjustedRemaining > 0 ? 'text-red-600' : 'text-emerald-600'}>
                      Rs. {(activeViewBillAdjustedRemaining > 0 ? activeViewBillAdjustedRemaining : 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {showSettings && <B2BPurchaseSettings onClose={() => setShowSettings(false)} />}
    </div>
  );
}
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, Receipt, Undo2, CheckCircle, 
  PackageOpen, Hash, Tag, FileText, 
  Trash2, ArrowRightLeft, ArrowLeft,
  Eye, RefreshCw, Banknote, Plus, Download,
  ArrowUp, ArrowDown, FileSpreadsheet, FileIcon,
  User, Calendar, Clock, Store, ArrowUpRight, ArrowDownLeft,
  X, Copy, Edit, CornerUpLeft, Settings
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import { 
  getInvoice, 
  getActiveProducts, 
  getSaleReturns, 
  deleteSaleReturn,
  updateSaleReturn 
} from '../../services/InvoiceService';
import { processReturn, updateReturn } from '../../services/SalesReturnService';
import POSReturnSettings from './POSReturnSettings';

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

export default function SalesReturnManagement() {
  // --- MASTER STATE ---
  const [viewMode, setViewMode] = useState('dashboard');
  const [showSettings, setShowSettings] = useState(false);
  const [returnsList, setReturnsList] = useState([]);
  const [activeProducts, setActiveProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // --- DASHBOARD STATE ---
  const [dashSearch, setDashSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'ReturnDate', direction: 'desc' });

  // --- CREATE/EDIT RETURN STATE ---
  const [searchQuery, setSearchQuery] = useState('');
  const [invoice, setInvoice] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [returnCart, setReturnCart] = useState([]);
  const [returnReason, setReturnReason] = useState('');
  const [editingReturn, setEditingReturn] = useState(null);
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split('T')[0]);
  
  // --- EXCHANGE STATE ---
  const [exchangeCart, setExchangeCart] = useState([]);
  const [exchangeSearch, setExchangeSearch] = useState('');
  const [showExchangeDropdown, setShowExchangeDropdown] = useState(false);

  // --- VIEW RETURN STATE ---
  const [viewReturn, setViewReturn] = useState(null);

  // --- INITIALIZATION ---
  useEffect(() => {
    if (viewMode === 'dashboard') fetchReturnsList();
    else if (viewMode === 'create') fetchProducts();
  }, [viewMode]);

  const fetchReturnsList = async () => {
    setIsRefreshing(true);
    try {
      const res = await getSaleReturns();
      setReturnsList(res.data || []);
    } catch (err) {
      console.error("Failed to fetch returns", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await getActiveProducts();
      const mapped = (res.data || []).map(p => ({
        productId: p.PID || p.id,
        productName: p.Name || p.name,
        price: p.RetailPrice || p.price,
        stock: p.Quantity || p.stock,
        barcode: p.Barcode || p.PID?.toString(),
        taxRate: p.OutputTax || 0,
        discount: parseFloat(p.Discount) || 0
      }));
      setActiveProducts(mapped);
    } catch (err) {
      console.error("Failed to fetch products", err);
    }
  };

  // Populate return cart from invoice items
  // Populate return cart from invoice items with correct previous returns
// FIXED: Include ALL previous returns when creating new return
const populateReturnCartFromInvoice = (inv) => {
    if (!inv) return;
    
    const invoiceNo = inv.invoiceNo || inv.InvoiceNo;
    const items = inv.items || inv.Items || [];
    
    // Calculate total previously returned quantities for each product from this invoice
    const previousReturnsMap = {};
    returnsList.forEach(ret => {
        if ((ret.InvoiceNo || '').toLowerCase() === (invoiceNo || '').toLowerCase()) {
            (ret.Items || []).forEach(retItem => {
                const productName = retItem.ProductName || retItem.productName;
                if (productName) {
                    previousReturnsMap[productName.toLowerCase()] = 
                        (previousReturnsMap[productName.toLowerCase()] || 0) + (retItem.ReturnQuantity || retItem.returnQuantity || 0);
                }
            });
        }
    });
    
    const cartItems = items.map(item => {
        const pId = item.productId || item.ProductId;
        const productName = (item.productName || item.ProductName || '').toLowerCase();
        const purchased = item.quantity || item.Quantity || 1;
        const prevReturned = previousReturnsMap[productName] || 0;
        
        let dpu = 0;
        if (item.discountPerUnit !== undefined) dpu = item.discountPerUnit;
        else if (item.DiscountPerUnit !== undefined) dpu = item.DiscountPerUnit;
        else if (item.discount !== undefined) dpu = item.discount;
        else if (item.Discount !== undefined) dpu = item.Discount;
        else if (item.discountAmount !== undefined) dpu = item.discountAmount / purchased;
        else if (item.DiscountAmount !== undefined) dpu = item.DiscountAmount / purchased;

        let tRate = item.taxRate || item.TaxRate || 0;
        if (!tRate) {
            const lineTotalTax = item.taxAmount || item.TaxAmount || item.tax || item.Tax || 0;
            const lineGross = (item.price || item.Price || item.unitPrice || item.UnitPrice || 0) * purchased;
            const lineNet = lineGross - (dpu * purchased);
            if (lineNet > 0) tRate = (lineTotalTax / lineNet) * 100;
        }

        return {
            productId: pId,
            productName: item.productName || item.ProductName,
            purchasedQty: purchased,
            prevReturnedQty: prevReturned,
            returnQuantity: 0,
            unitPrice: item.price || item.Price || item.unitPrice || item.UnitPrice || 0,
            discountPerUnit: dpu,
            taxRate: tRate
        };
    });
    
    setReturnCart(cartItems);
};

  // --- DASHBOARD DATA PREP & SORTING ---
  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const sortedAndFilteredReturns = useMemo(() => {
    let filtered = returnsList.filter(r => 
      (r.ReturnNo && r.ReturnNo.toLowerCase().includes(dashSearch.toLowerCase())) ||
      (r.InvoiceNo && r.InvoiceNo.toLowerCase().includes(dashSearch.toLowerCase())) ||
      (r.CustomerName && r.CustomerName.toLowerCase().includes(dashSearch.toLowerCase()))
    );

    filtered.sort((a, b) => {
      let valA = a[sortConfig.key] || '';
      let valB = b[sortConfig.key] || '';
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      
      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
    return filtered;
  }, [returnsList, dashSearch, sortConfig]);

  // --- DASHBOARD COUNTERS ---
  const dashboardStats = useMemo(() => {
    let totalCashGiven = 0;
    let totalCashReceived = 0;
    
    returnsList.forEach(r => {
      if (r.TotalRefundAmount >= 0) totalCashGiven += r.TotalRefundAmount;
      else totalCashReceived += Math.abs(r.TotalRefundAmount);
    });

    return {
      totalReturns: returnsList.length,
      totalCashGiven,
      totalCashReceived,
      netImpact: totalCashGiven - totalCashReceived
    };
  }, [returnsList]);

  // --- EXPORT FUNCTIONS (unchanged) ---
  const generateSinglePDF = (ret) => {
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.setTextColor(249, 115, 22);
    doc.setFont("helvetica", "bold");
    doc.text("SALES RETURN NOTE", 14, 22);
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text("Return Record", 14, 28);
    doc.setTextColor(150, 150, 150);
    doc.text(`Return No: ${ret.ReturnNo}`, 14, 34);
    doc.text(`Date: ${new Date(ret.ReturnDate).toLocaleDateString()}`, 14, 40);
    doc.text(`Ref Invoice: ${ret.InvoiceNo || 'N/A'}`, 140, 34);
    doc.text(`Customer: ${ret.CustomerName || 'Walk-in'}`, 140, 40);
    doc.setDrawColor(254, 215, 170);
    doc.line(14, 46, 196, 46);
    let startY = 54;
    if (ret.Items && ret.Items.length > 0) {
      doc.setFontSize(14);
      doc.setTextColor(225, 29, 72);
      doc.setFont("helvetica", "bold");
      doc.text("Items Returned to Store", 14, startY);
      autoTable(doc, {
        startY: startY + 5,
        head: [['Product', 'Qty', 'Unit Price', 'Discount', 'Tax', 'Refund Value']],
        body: ret.Items.map(i => [
          i.ProductName, i.ReturnQuantity, `Rs. ${i.UnitPrice.toFixed(2)}`, 
          `Rs. ${i.DiscountAmount.toFixed(2)}`, `Rs. ${i.TaxAmount.toFixed(2)}`, 
          `Rs. ${i.RefundAmount.toFixed(2)}`
        ]),
        theme: 'grid',
        headStyles: { fillColor: [225, 29, 72], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 9, textColor: [50, 50, 50] },
        alternateRowStyles: { fillColor: [255, 241, 242] },
        columnStyles: { 1: { halign: 'center' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right', fontStyle: 'bold' } }
      });
      startY = doc.lastAutoTable.finalY + 10;
    }
    if (ret.ExchangeItems && ret.ExchangeItems.length > 0) {
      doc.setFontSize(14);
      doc.setTextColor(249, 115, 22);
      doc.setFont("helvetica", "bold");
      doc.text("Items Given to Customer", 14, startY);
      autoTable(doc, {
        startY: startY + 5,
        head: [['Product', 'Qty', 'Unit Price', 'Discount', 'Tax', 'Total Value']],
        body: ret.ExchangeItems.map(i => {
          const val = ((i.Price * i.Quantity) + i.TaxAmount - i.DiscountAmount).toFixed(2);
          return [i.ProductName, i.Quantity, `Rs. ${i.Price.toFixed(2)}`, `Rs. ${i.DiscountAmount.toFixed(2)}`, `Rs. ${i.TaxAmount.toFixed(2)}`, `Rs. ${val}`]
        }),
        theme: 'grid',
        headStyles: { fillColor: [249, 115, 22], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 9, textColor: [50, 50, 50] },
        alternateRowStyles: { fillColor: [255, 247, 237] },
        columnStyles: { 1: { halign: 'center' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right', fontStyle: 'bold' } }
      });
      startY = doc.lastAutoTable.finalY + 15;
    }
    doc.setFontSize(14);
    const isRefund = ret.TotalRefundAmount >= 0;
    doc.setTextColor(isRefund ? 225 : 249, isRefund ? 29 : 115, isRefund ? 72 : 22);
    doc.setFont("helvetica", "bold");
    doc.text(`NET SETTLEMENT: ${isRefund ? 'Refunded' : 'Collected'} Rs. ${Math.abs(ret.TotalRefundAmount).toFixed(2)}`, 14, startY);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.setFont("helvetica", "normal");
    doc.text("Generated by POS System", 105, 280, { align: 'center' });
    doc.save(`Return_${ret.ReturnNo}.pdf`);
  };

  const exportAllPDF = () => {
    const doc = new jsPDF('landscape');
    const pageWidth = doc.internal.pageSize.getWidth();
    const now = new Date();
    const dateString = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    const timeString = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(249, 115, 22);
    doc.text("SALES RETURNS & EXCHANGES REPORT", pageWidth / 2, 22, { align: 'center' });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated on: ${dateString} at ${timeString}`, pageWidth / 2, 32, { align: 'center' });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(249, 115, 22);
    doc.text("Statistics Summary:", 14, 48);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    let startY = 58;
    const lineSpacing = 8;
    doc.text(`• Total Returns: ${dashboardStats.totalReturns}`, 14, startY);
    doc.text(`• Total Cash Given (Refunds): Rs. ${dashboardStats.totalCashGiven.toFixed(2)}`, 14, startY + lineSpacing);
    doc.text(`• Total Cash Received: Rs. ${dashboardStats.totalCashReceived.toFixed(2)}`, 14, startY + lineSpacing * 2);
    doc.text(`• Net Impact: ${dashboardStats.netImpact >= 0 ? '-' : '+'} Rs. ${Math.abs(dashboardStats.netImpact).toFixed(2)}`, 14, startY + lineSpacing * 3);
    autoTable(doc, {
      startY: 105,
      head: [['Date', 'Return No', 'Invoice', 'Customer', 'Reason', 'Net Amount']],
      body: sortedAndFilteredReturns.map(r => [
        new Date(r.ReturnDate).toLocaleDateString(),
        r.ReturnNo,
        r.InvoiceNo || 'N/A',
        r.CustomerName || 'Walk-in',
        r.Reason || '',
        `Rs. ${r.TotalRefundAmount.toFixed(2)}`
      ]),
      theme: 'grid',
      headStyles: { fillColor: [249, 115, 22], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [255, 247, 237] },
      styles: { fontSize: 9, textColor: [0, 0, 0] },
      columnStyles: { 5: { halign: 'right', fontStyle: 'bold' } }
    });
    doc.save("All_Returns_Report.pdf");
  };

  const exportAllExcel = () => {
    const headers = ['Date', 'Return No', 'Invoice No', 'Customer', 'Reason', 'Net Amount'];
    const rows = sortedAndFilteredReturns.map(r => [
      new Date(r.ReturnDate).toLocaleDateString(),
      r.ReturnNo,
      r.InvoiceNo || 'N/A',
      `"${r.CustomerName || 'Walk-in'}"`,
      `"${r.Reason ? r.Reason.replace(/"/g, '""') : ''}"`,
      r.TotalRefundAmount
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "Returns_Report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- ACTIONS ---
  const handleDeleteReturn = async (returnNo) => {
    if (window.confirm(`Are you sure you want to delete return ${returnNo}? This reverts inventory.`)) {
      try {
        await deleteSaleReturn(returnNo);
        alert('Return deleted successfully!');
        fetchReturnsList();
      } catch (err) {
        console.error(err);
        alert('Failed to delete return.');
      }
    }
  };

  // FIXED: Handle Edit Return - now properly gets the original invoice data
 // FIXED: Handle Edit Return - now properly calculates previous returns and available quantities
const handleEditReturn = async (ret) => {
    setEditingReturn(ret);
    setReturnDate(new Date(ret.ReturnDate).toISOString().split('T')[0]);
    setReturnReason(ret.Reason || '');
    
    try {
      // Fetch the original invoice to get original purchased quantities
      const response = await getInvoice(ret.InvoiceNo);
      const originalInvoice = response.data;
      
      if (originalInvoice) {
        setInvoice({
          invoiceNo: ret.InvoiceNo,
          customerName: ret.CustomerName,
          items: originalInvoice.items || originalInvoice.Items || []
        });
        
        // Get ALL returns for this invoice (including the one being edited)
        const allReturnsForInvoice = returnsList.filter(
          r => r.InvoiceNo === ret.InvoiceNo
        );
        
        // Build return cart with CORRECT previous returns (excluding current return)
        const originalItems = originalInvoice.items || originalInvoice.Items || [];
        const cartItems = originalItems.map(invItem => {
          const pId = invItem.productId || invItem.ProductId;
          const productName = (invItem.productName || invItem.ProductName || '').toLowerCase();
          const originalPurchased = invItem.quantity || invItem.Quantity || 1;
          
          // Calculate TOTAL previously returned quantity from ALL returns
          let totalPreviouslyReturned = 0;
          allReturnsForInvoice.forEach(returnRecord => {
            // Skip the current return being edited
            if (returnRecord.ReturnNo === ret.ReturnNo) return;
            
            (returnRecord.Items || []).forEach(retItem => {
              const retProductName = (retItem.ProductName || retItem.productName || '').toLowerCase();
              if (retProductName === productName || retItem.ProductId === pId || retItem.productId === pId) {
                totalPreviouslyReturned += retItem.ReturnQuantity || retItem.returnQuantity || 0;
              }
            });
          });
          
          // Find the CURRENT return quantity for this item
          const currentReturnItem = (ret.Items || []).find(
            ri => (ri.ProductId || ri.productId) === pId || 
                  (ri.ProductName || ri.productName || '').toLowerCase() === productName
          );
          const currentReturnQty = currentReturnItem ? (currentReturnItem.ReturnQuantity || currentReturnItem.returnQuantity || 0) : 0;
          
          // Available = Original Purchased - Total Previously Returned (by OTHER returns)
          const availableQty = originalPurchased - totalPreviouslyReturned;
          
          let dpu = 0;
          if (invItem.discountPerUnit !== undefined) dpu = invItem.discountPerUnit;
          else if (invItem.DiscountPerUnit !== undefined) dpu = invItem.DiscountPerUnit;
          else if (invItem.discount !== undefined) dpu = invItem.discount;
          else if (invItem.Discount !== undefined) dpu = invItem.Discount;
          else if (invItem.discountAmount !== undefined) dpu = invItem.discountAmount / originalPurchased;
          else if (invItem.DiscountAmount !== undefined) dpu = invItem.DiscountAmount / originalPurchased;

          let tRate = invItem.taxRate || invItem.TaxRate || 0;
          if (!tRate) {
            const lineTotalTax = invItem.taxAmount || invItem.TaxAmount || invItem.tax || invItem.Tax || 0;
            const lineGross = (invItem.price || invItem.Price || invItem.unitPrice || invItem.UnitPrice || 0) * originalPurchased;
            const lineNet = lineGross - (dpu * originalPurchased);
            if (lineNet > 0) tRate = (lineTotalTax / lineNet) * 100;
          }

          return {
            productId: pId,
            productName: invItem.productName || invItem.ProductName,
            purchasedQty: originalPurchased,           // Original invoice quantity
            prevReturnedQty: totalPreviouslyReturned,   // Previously returned by OTHER returns
            returnQuantity: currentReturnQty,           // Current return quantity being edited
            unitPrice: invItem.price || invItem.Price || invItem.unitPrice || invItem.UnitPrice || 0,
            discountPerUnit: dpu,
            taxRate: tRate
          };
        });
        
        setReturnCart(cartItems);
      }
    } catch (err) {
      console.error("Failed to fetch original invoice for editing", err);
      
      // Fallback: Build from existing return data
      setInvoice({
        invoiceNo: ret.InvoiceNo,
        customerName: ret.CustomerName,
        items: (ret.Items || []).map(item => ({
          productId: item.ProductId || item.productId,
          ProductId: item.ProductId || item.productId,
          productName: item.ProductName,
          ProductName: item.ProductName,
          price: item.UnitPrice,
          Price: item.UnitPrice,
          quantity: item.ReturnQuantity,
          Quantity: item.ReturnQuantity,
          returnedQuantity: 0,
          ReturnedQuantity: 0
        }))
      });
      
      // Pre-populate with current return data as fallback
      setReturnCart((ret.Items || []).map(item => ({
        productId: item.ProductId || item.productId,
        productName: item.ProductName,
        purchasedQty: item.ReturnQuantity,
        prevReturnedQty: 0,
        returnQuantity: item.ReturnQuantity,
        unitPrice: item.UnitPrice,
        discountPerUnit: item.DiscountAmount / (item.ReturnQuantity || 1),
        taxRate: item.TaxRate || 0
      })));
    }
    
    // Populate exchange cart
    setExchangeCart((ret.ExchangeItems || []).map(item => ({
      productId: item.ProductId || item.productId,
      productName: item.ProductName,
      quantity: item.Quantity,
      price: item.Price,
      discountPerUnit: item.DiscountAmount / (item.Quantity || 1),
      taxRate: item.TaxRate || 0,
      maxStock: item.Quantity
    })));
    
    setViewMode('create');
};

  const clearCreateForm = () => {
    setInvoice(null);
    setSearchQuery('');
    setReturnCart([]);
    setExchangeCart([]);
    setReturnReason('');
    setError('');
    setEditingReturn(null);
    setReturnDate(new Date().toISOString().split('T')[0]);
  };

  const handleBackToDashboard = () => {
    clearCreateForm();
    setViewMode('dashboard');
  };

  // --- CART LOGIC ---
const handleSearchInvoice = async (e) => {
    e?.preventDefault();
    if (!searchQuery.trim()) return;
    setIsLoading(true); setError(''); 
    try {
      // Fetch returns list first to have latest data
      await fetchReturnsList();
      
      const response = await getInvoice(searchQuery.trim());
      if (response.data) {
        setInvoice(response.data);
        // Now populate with updated returnsList
        const inv = response.data;
        const invoiceNo = inv.invoiceNo || inv.InvoiceNo;
        const items = inv.items || inv.Items || [];
        
        const previousReturnsMap = {};
        returnsList.forEach(ret => {
            if ((ret.InvoiceNo || '').toLowerCase() === (invoiceNo || '').toLowerCase()) {
                (ret.Items || []).forEach(retItem => {
                    const productName = retItem.ProductName || retItem.productName;
                    if (productName) {
                        previousReturnsMap[productName.toLowerCase()] = 
                            (previousReturnsMap[productName.toLowerCase()] || 0) + (retItem.ReturnQuantity || retItem.returnQuantity || 0);
                    }
                });
            }
        });
        
        // Use a local version to avoid stale state
        const cartItems = items.map(item => {
            const pId = item.productId || item.ProductId;
            const productName = (item.productName || item.ProductName || '').toLowerCase();
            const purchased = item.quantity || item.Quantity || 1;
            const prevReturned = previousReturnsMap[productName] || 0;
            
            let dpu = 0;
            if (item.discountPerUnit !== undefined) dpu = item.discountPerUnit;
            else if (item.DiscountPerUnit !== undefined) dpu = item.DiscountPerUnit;
            else if (item.discount !== undefined) dpu = item.discount;
            else if (item.Discount !== undefined) dpu = item.Discount;
            else if (item.discountAmount !== undefined) dpu = item.discountAmount / purchased;
            else if (item.DiscountAmount !== undefined) dpu = item.DiscountAmount / purchased;

            let tRate = item.taxRate || item.TaxRate || 0;
            if (!tRate) {
                const lineTotalTax = item.taxAmount || item.TaxAmount || item.tax || item.Tax || 0;
                const lineGross = (item.price || item.Price || item.unitPrice || item.UnitPrice || 0) * purchased;
                const lineNet = lineGross - (dpu * purchased);
                if (lineNet > 0) tRate = (lineTotalTax / lineNet) * 100;
            }

            return {
                productId: pId,
                productName: item.productName || item.ProductName,
                purchasedQty: purchased,
                prevReturnedQty: prevReturned,
                returnQuantity: 0,
                unitPrice: item.price || item.Price || item.unitPrice || item.UnitPrice || 0,
                discountPerUnit: dpu,
                taxRate: tRate
            };
        });
        
        setReturnCart(cartItems);
      }
      else setError('Invoice not found.');
    } catch (err) {
      setError('Failed to fetch invoice.');
    } finally {
      setIsLoading(false);
    }
};

  // FIXED: Allow empty/backspace by handling the value properly
 // FIXED: Allow empty/backspace by handling the value properly
const updateReturnQty = (productId, newValue) => {
    const item = returnCart.find(i => i.productId === productId);
    if (!item) return;
    
    // Allow empty string for clearing the input
    if (newValue === '' || newValue === '0') {
      setReturnCart(prev => prev.map(i => 
        i.productId === productId ? { ...i, returnQuantity: 0 } : i
      ));
      return;
    }
    
    const qty = parseInt(newValue);
    if (isNaN(qty) || qty < 0) return;
    
    // Available = Purchased - Previously Returned (by other returns)
    const available = item.purchasedQty - item.prevReturnedQty;
    
    if (qty > available) {
      alert(`Cannot return more than ${available}. Maximum available: ${available} (Purchased: ${item.purchasedQty}, Previously Returned: ${item.prevReturnedQty})`);
      setReturnCart(prev => prev.map(i => 
        i.productId === productId ? { ...i, returnQuantity: available } : i
      ));
      return;
    }
    
    setReturnCart(prev => prev.map(i => 
      i.productId === productId ? { ...i, returnQuantity: qty } : i
    ));
};

  const exchangeSearchResults = useMemo(() => {
    if (exchangeSearch.length < 2) return [];
    return activeProducts.filter(p => 
      p.productName.toLowerCase().includes(exchangeSearch.toLowerCase()) || 
      (p.barcode && p.barcode.includes(exchangeSearch))
    );
  }, [exchangeSearch, activeProducts]);

  const addToExchangeCart = (product) => {
    if (product.stock <= 0) return alert('Out of stock!');
    setExchangeCart(prev => {
      const existing = prev.find(c => c.productId === product.productId);
      if (existing) {
        if (existing.quantity >= product.stock) return alert('Not enough stock.'), prev;
        return prev.map(c => c.productId === product.productId ? { ...c, quantity: c.quantity + 1 } : c);
      }
      return [...prev, {
        productId: product.productId,
        productName: product.productName,
        quantity: 1,
        price: product.price,
        discountPerUnit: product.discount || 0,
        taxRate: product.taxRate || 0,
        maxStock: product.stock
      }];
    });
    setExchangeSearch(''); setShowExchangeDropdown(false);
  };

  // FIXED: Allow empty/backspace for exchange quantity
  const updateExchangeQty = (productId, newValue) => {
    const item = exchangeCart.find(i => i.productId === productId);
    if (!item) return;
    
    if (newValue === '' || newValue === '0') {
      setExchangeCart(prev => prev.map(i => 
        i.productId === productId ? { ...i, quantity: 0 } : i
      ));
      return;
    }
    
    const qty = parseInt(newValue);
    if (isNaN(qty) || qty < 0) return;
    
    if (qty > item.maxStock) {
      alert(`Only ${item.maxStock} in stock.`);
      setExchangeCart(prev => prev.map(i => 
        i.productId === productId ? { ...i, quantity: item.maxStock } : i
      ));
      return;
    }
    
    setExchangeCart(prev => prev.map(i => 
      i.productId === productId ? { ...i, quantity: qty } : i
    ));
  };

  // --- FINANCE CALCULATIONS ---
  const summary = useMemo(() => {
    let returnSubTotal = 0, returnTax = 0, returnDiscount = 0;
    returnCart.forEach(item => {
      const gross = item.unitPrice * item.returnQuantity;
      const disc = item.discountPerUnit * item.returnQuantity;
      const net = gross - disc;
      const tax = net * (item.taxRate / 100);
      returnSubTotal += gross; returnTax += tax; returnDiscount += disc;
    });

    let exchangeSubTotal = 0, exchangeTax = 0, exchangeDiscount = 0;
    exchangeCart.forEach(item => {
      const gross = item.price * item.quantity;
      const disc = item.discountPerUnit * item.quantity;
      const net = gross - disc;
      const tax = net * (item.taxRate / 100);
      exchangeSubTotal += gross; exchangeTax += tax; exchangeDiscount += disc;
    });

    const totalReturnValue = (returnSubTotal - returnDiscount) + returnTax;
    const totalExchangeValue = (exchangeSubTotal - exchangeDiscount) + exchangeTax;
    const netAmount = totalReturnValue - totalExchangeValue;

    return {
      returnSubTotal, returnTax, returnDiscount, totalReturnValue,
      exchangeSubTotal, exchangeTax, exchangeDiscount, totalExchangeValue, netAmount,
      totalReturnItems: returnCart.reduce((s, i) => s + i.returnQuantity, 0),
      totalExchangeItems: exchangeCart.reduce((s, i) => s + i.quantity, 0)
    };
  }, [returnCart, exchangeCart]);

  const handleSubmitReturn = async () => {
    // Filter out items with 0 quantity
    const activeReturnItems = returnCart.filter(item => item.returnQuantity > 0);
    const activeExchangeItems = exchangeCart.filter(item => item.quantity > 0);
    
    if (!activeReturnItems.length && !activeExchangeItems.length) return alert('No items selected.');
    setIsProcessing(true);
    try {
      const payload = {
        returnNo: editingReturn ? editingReturn.ReturnNo : `RET-${Date.now().toString().slice(-6)}`,
        invoiceNo: invoice?.invoiceNo || invoice?.InvoiceNo || (editingReturn ? editingReturn.InvoiceNo : ''),
        customerName: invoice?.customerName || invoice?.CustomerName || (editingReturn ? editingReturn.CustomerName : 'Walk-in'),
        reason: returnReason || 'Customer Request',
        returnDate: returnDate,
        
        subTotalAmount: (summary.returnSubTotal - summary.returnDiscount) - (summary.exchangeSubTotal - summary.exchangeDiscount),
        taxAmount: summary.returnTax - summary.exchangeTax,
        totalDiscountAmount: 0, 
        totalRefundAmount: summary.netAmount,
        
        items: activeReturnItems.map(item => {
          const disc = item.discountPerUnit * item.returnQuantity;
          const net = (item.unitPrice * item.returnQuantity) - disc;
          const tax = net * (item.taxRate / 100);
          return {
            productId: item.productId,
            productName: item.productName,
            returnQuantity: item.returnQuantity,
            unitPrice: item.unitPrice,
            discountAmount: disc,
            taxAmount: tax,
            taxRate: item.taxRate,
            refundAmount: net + tax
          };
        }),
        exchangeItems: activeExchangeItems.map(item => {
          const disc = item.discountPerUnit * item.quantity;
          const net = (item.price * item.quantity) - disc;
          const tax = net * (item.taxRate / 100);
          return {
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            price: item.price,
            discountAmount: disc,
            taxAmount: tax,
            taxRate: item.taxRate
          };
        })
      };

      if (editingReturn) {
        await updateReturn(editingReturn.ReturnNo, payload);
      } else {
        await processReturn(payload);
      }
      
      alert(`Transaction ${editingReturn ? 'updated' : 'completed'} successfully! ${summary.netAmount >= 0 ? 'Refund issued' : 'Payment collected'}: Rs. ${Math.abs(summary.netAmount).toFixed(2)}`);
      handleBackToDashboard();
    } catch (err) {
      alert(`Failed to ${editingReturn ? 'update' : 'process'} transaction.`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyText = (text) => {
    navigator.clipboard.writeText(text);
  };

  const handleViewReturn = (ret) => {
    setViewReturn(ret);
  };

  const handleCloseView = () => {
    setViewReturn(null);
  };

  // ==========================================
  // RENDER: DASHBOARD VIEW
  // ==========================================
  if (viewMode === 'dashboard') {
    return (
      <div className="h-full font-['Inter',sans-serif] flex flex-col">
        <div className="flex-1 overflow-auto">
          <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-orange-100 via-slate-50 to-rose-100">
            
            <div className="absolute top-0 left-0 w-96 h-96 bg-orange-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-96 h-96 bg-rose-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
            <div className="absolute -bottom-8 left-20 w-72 h-72 bg-orange-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

            <div className="absolute top-0 right-0 hidden sm:flex items-center gap-2 font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20 text-orange-700">
              <Clock size={16} />
              <LiveClock format="full" />
            </div>

            <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                <div>
                  <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm">
                    Sales <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-rose-600">Returns & Exchanges</span>
                  </h1>
                  <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                    Manage customer returns, exchanges, and refund settlements.
                  </p>
                </div>
                <div className="sm:hidden flex items-center gap-2 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center text-orange-700">
                  <Clock size={16} />
                  <LiveClock format="timeOnly" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className="p-3.5 text-white rounded-2xl shadow-inner bg-gradient-to-br from-blue-400 to-indigo-500">
                    <CornerUpLeft size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Returns</p>
                    <p className="text-2xl font-black text-slate-800">{dashboardStats.totalReturns}</p>
                  </div>
                </div>
                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className="p-3.5 text-white rounded-2xl shadow-inner bg-gradient-to-br from-emerald-400 to-teal-500">
                    <ArrowDownLeft size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Cash Given (Refunds)</p>
                    <p className="text-2xl font-black text-rose-600">Rs. {dashboardStats.totalCashGiven.toFixed(2)}</p>
                  </div>
                </div>
                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className="p-3.5 text-white rounded-2xl shadow-inner bg-gradient-to-br from-purple-400 to-violet-500">
                    <ArrowUpRight size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Cash Received</p>
                    <p className="text-2xl font-black text-orange-600">Rs. {dashboardStats.totalCashReceived.toFixed(2)}</p>
                  </div>
                </div>
                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className="p-3.5 text-white rounded-2xl shadow-inner bg-gradient-to-br from-red-400 to-rose-500">
                    <Banknote size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Net Impact</p>
                    <p className={`text-2xl font-black ${dashboardStats.netImpact >= 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {dashboardStats.netImpact >= 0 ? '-' : '+'} Rs. {Math.abs(dashboardStats.netImpact).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col xl:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-orange-900/5 border border-white">
                <div className="relative w-full xl:w-96 flex-1">
                  <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-orange-400" />
                  <input 
                    type="text" 
                    placeholder="Search by Return No, Invoice, Customer..." 
                    value={dashSearch}
                    onChange={(e) => setDashSearch(e.target.value)}
                    className="w-full pl-11 pr-4 py-3.5 bg-white/50 border border-orange-100 rounded-2xl outline-none focus:ring-2 focus:ring-orange-400 text-slate-800 placeholder-slate-400 font-bold transition-all shadow-sm"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button onClick={fetchReturnsList} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-blue-600 hover:text-white hover:border-blue-500 hover:bg-blue-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-blue-500/20" title="Refresh">
                      <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} /> <span className="sm:hidden">Refresh</span>
                    </button>
                    <button onClick={exportAllPDF} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-rose-500/20" title="Export as PDF">
                      <FileText size={20} /> <span className="sm:hidden">PDF</span>
                    </button>
                    <button onClick={exportAllExcel} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-emerald-500/20" title="Export as Excel">
                      <FileSpreadsheet size={20} /> <span className="sm:hidden">Excel</span>
                    </button>
                    <button 
  onClick={() => setShowSettings(true)}
  className="p-2.5 rounded-xl font-bold bg-white text-orange-600 hover:bg-orange-50 transition-all border border-orange-200 shadow-sm"
  title="POS Return Accounting Settings"
>
  <Settings size={20} />
</button>
                  </div>
                  <button 
                    onClick={() => { clearCreateForm(); setViewMode('create'); }} 
                    className="w-full sm:w-auto flex items-center justify-center gap-2 text-white px-8 py-3.5 rounded-2xl font-black shadow-lg transform hover:-translate-y-1 transition-all duration-300 bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 shadow-orange-500/30"
                  >
                    <Plus size={22} strokeWidth={2.5} /> New Return/Exchange
                  </button>
                </div>
              </div>

              <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] shadow-lg border-6 border-orange-400 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
                  <table className="w-full text-left border-separate border-spacing-y-2">
                    <thead className="text-orange-500 uppercase text-[10px] font-black tracking-wider px-4 sticky top-0 bg-white/90 backdrop-blur z-10">
                      <tr>
                        {['ReturnDate', 'ReturnNo', 'InvoiceNo', 'CustomerName', 'Reason', 'TotalRefundAmount'].map(key => (
                          <th key={key} className="p-3 cursor-pointer hover:bg-orange-50 rounded-lg transition-colors" onClick={() => handleSort(key)}>
                            <div className="flex items-center gap-1">
                              {key === 'ReturnDate' ? 'Date' : key === 'ReturnNo' ? 'Return No' : key === 'InvoiceNo' ? 'Invoice No' : key === 'CustomerName' ? 'Customer' : key === 'Reason' ? 'Reason' : 'Net Amount'}
                              {sortConfig.key === key && (sortConfig.direction === 'asc' ? <ArrowUp size={12}/> : <ArrowDown size={12}/>)}
                            </div>
                          </th>
                        ))}
                        <th className="p-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {isRefreshing ? (
                        <tr><td colSpan="7" className="text-center py-10 font-bold text-slate-400">Loading...</td></tr>
                      ) : sortedAndFilteredReturns.length === 0 ? (
                        <tr><td colSpan="7" className="text-center py-10 font-bold text-orange-400">No records found.</td></tr>
                      ) : (
                        sortedAndFilteredReturns.map((ret) => {
                          const isRefund = ret.TotalRefundAmount >= 0;
                          return (
                            <tr key={ret.ReturnId || ret.ReturnNo} className="bg-white hover:border-orange-300 shadow-sm border border-orange-100 transition-all rounded-xl group">
                              <td className="p-3 pl-4 rounded-l-xl font-bold text-slate-700 text-sm">{new Date(ret.ReturnDate).toLocaleDateString()}</td>
                              <td className="p-3 font-black text-rose-600 text-sm">{ret.ReturnNo}</td>
                              <td className="p-3 font-bold text-slate-600 text-sm">{ret.InvoiceNo || 'N/A'}</td>
                              <td className="p-3 font-bold text-slate-700 text-sm">{ret.CustomerName || 'Walk-in'}</td>
                              <td className="p-3 text-slate-500 text-xs font-medium max-w-[150px] truncate">{ret.Reason || '-'}</td>
                              <td className="p-3">
                                <span className={`font-black px-2 py-1 rounded-md text-xs ${isRefund ? 'bg-rose-100 text-rose-700' : 'bg-orange-100 text-orange-700'}`}>
                                  {isRefund ? 'Refund: ' : 'Paid: '} Rs. {Math.abs(ret.TotalRefundAmount).toFixed(2)}
                                </span>
                              </td>
                              <td className="p-3 pr-4 rounded-r-xl">
                                <div className="flex justify-center gap-1.5">
                                  <button onClick={() => handleViewReturn(ret)} className="p-2 bg-slate-50 hover:bg-orange-100 text-slate-600 hover:text-orange-600 rounded-lg" title="View Return"><Eye size={16} /></button>
                                  <button onClick={() => handleEditReturn(ret)} className="p-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 hover:text-indigo-700 rounded-lg" title="Edit Return"><Edit size={16} /></button>
                                  <button onClick={() => generateSinglePDF(ret)} className="p-2 bg-slate-50 hover:bg-orange-100 text-slate-600 hover:text-orange-600 rounded-lg" title="Download PDF"><Download size={16} /></button>
                                  <button onClick={() => handleDeleteReturn(ret.ReturnNo)} className="p-2 bg-slate-50 hover:bg-red-100 text-slate-600 hover:text-red-600 rounded-lg" title="Delete Return"><Trash2 size={16} /></button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* View Return Modal */}
        {viewReturn && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-sm">
            <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-y-auto custom-scrollbar animate-fade-in-up">
              <div className="sticky top-0 right-0 p-4 flex justify-between items-center bg-slate-50/90 backdrop-blur border-b border-slate-100 z-10 rounded-t-3xl">
                <h2 className="text-lg font-black text-slate-800">Return Details</h2>
                <button onClick={handleCloseView} className="p-2 bg-white text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-xl border border-slate-200 transition shadow-sm">
                  <X size={24} />
                </button>
              </div>

              <div className="p-6 sm:p-10 bg-white text-slate-800">
                <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-orange-500 pb-6 sm:pb-8 mb-6 sm:mb-8 gap-4 sm:gap-0">
                  <div>
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">SALES RETURN NOTE</h1>
                    <div className="flex items-center gap-3 mt-1">
                      <p className="text-orange-500 font-bold tracking-widest text-xs sm:text-sm uppercase">Return Record</p>
                    </div>
                  </div>
                  <div className="sm:text-right flex flex-col items-start sm:items-end">
                    <p className="font-bold text-slate-500 uppercase text-xs tracking-wider mb-1">Return No</p>
                    <div className="flex items-center gap-2 group">
                      <button onClick={() => handleCopyText(viewReturn.ReturnNo)} className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-all">
                        <Copy size={18} />
                      </button>
                      <p className="text-xl sm:text-2xl font-black">{viewReturn.ReturnNo}</p>
                    </div>
                    <div className="flex flex-wrap items-center sm:justify-end gap-2 mt-1 sm:mt-2">
                      <span className={`inline-block text-[10px] uppercase tracking-wider px-3 py-1 rounded-full font-black border ${viewReturn.TotalRefundAmount >= 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-orange-50 text-orange-700 border-orange-200'}`}>
                        {viewReturn.TotalRefundAmount >= 0 ? 'Refund Issued' : 'Payment Collected'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-12 mb-8 sm:mb-10">
                  <div>
                    <p className="text-xs font-bold text-orange-400 uppercase tracking-widest mb-2 border-b border-orange-100 pb-1">Customer Details</p>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-800">{viewReturn.CustomerName || 'Walk-in Customer'}</h3>
                    {viewReturn.Reason && <p className="text-slate-500 mt-1 font-medium">Reason: {viewReturn.Reason}</p>}
                  </div>
                  <div className="sm:text-right">
                    <p className="text-xs font-bold text-orange-400 uppercase tracking-widest mb-2 border-b border-orange-100 pb-1">Details</p>
                    <div className="flex sm:justify-end gap-6">
                      <div>
                        <p className="text-slate-400 text-xs sm:text-sm font-medium">Return Date</p>
                        <p className="font-bold text-sm sm:text-base">{new Date(viewReturn.ReturnDate).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-xs sm:text-sm font-medium">Ref Invoice</p>
                        <p className="font-bold text-sm sm:text-base">{viewReturn.InvoiceNo || 'N/A'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {viewReturn.Items && viewReturn.Items.length > 0 && (
                  <div className="mb-8 sm:mb-10">
                    <h3 className="text-sm font-black text-rose-600 uppercase tracking-wider mb-3">Items Returned to Store</h3>
                    <div className="overflow-x-auto custom-scrollbar pb-4">
                      <table className="w-full text-left border-collapse min-w-[800px]">
                        <thead>
                          <tr className="bg-rose-50 text-rose-800 text-xs uppercase tracking-wider">
                            <th className="p-3 font-black border-y-2 border-rose-200 rounded-l-lg">Product</th>
                            <th className="p-3 font-black border-y-2 border-rose-200 text-center">Qty</th>
                            <th className="p-3 font-black border-y-2 border-rose-200 text-right">Unit Price</th>
                            <th className="p-3 font-black border-y-2 border-rose-200 text-right">Discount</th>
                            <th className="p-3 font-black border-y-2 border-rose-200 text-right">Tax</th>
                            <th className="p-3 font-black border-y-2 border-rose-200 text-right rounded-r-lg">Refund Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rose-50">
                          {viewReturn.Items.map((item, idx) => (
                            <tr key={idx}>
                              <td className="p-4 font-bold text-slate-800">{item.ProductName}</td>
                              <td className="p-4 text-center font-medium">{item.ReturnQuantity}</td>
                              <td className="p-4 text-right font-medium">Rs. {item.UnitPrice.toFixed(2)}</td>
                              <td className="p-4 text-right font-medium text-emerald-500">Rs. {item.DiscountAmount.toFixed(2)}</td>
                              <td className="p-4 text-right font-medium text-slate-500">Rs. {item.TaxAmount.toFixed(2)}</td>
                              <td className="p-4 text-right font-black text-rose-600">Rs. {item.RefundAmount.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {viewReturn.ExchangeItems && viewReturn.ExchangeItems.length > 0 && (
                  <div className="mb-8 sm:mb-10">
                    <h3 className="text-sm font-black text-orange-600 uppercase tracking-wider mb-3">Items Given to Customer</h3>
                    <div className="overflow-x-auto custom-scrollbar pb-4">
                      <table className="w-full text-left border-collapse min-w-[800px]">
                        <thead>
                          <tr className="bg-orange-50 text-orange-800 text-xs uppercase tracking-wider">
                            <th className="p-3 font-black border-y-2 border-orange-200 rounded-l-lg">Product</th>
                            <th className="p-3 font-black border-y-2 border-orange-200 text-center">Qty</th>
                            <th className="p-3 font-black border-y-2 border-orange-200 text-right">Unit Price</th>
                            <th className="p-3 font-black border-y-2 border-orange-200 text-right">Discount</th>
                            <th className="p-3 font-black border-y-2 border-orange-200 text-right">Tax</th>
                            <th className="p-3 font-black border-y-2 border-orange-200 text-right rounded-r-lg">Total Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-orange-50">
                          {viewReturn.ExchangeItems.map((item, idx) => {
                            const itemTotal = (item.Price * item.Quantity) + item.TaxAmount - item.DiscountAmount;
                            return (
                              <tr key={idx}>
                                <td className="p-4 font-bold text-slate-800">{item.ProductName}</td>
                                <td className="p-4 text-center font-medium">{item.Quantity}</td>
                                <td className="p-4 text-right font-medium">Rs. {item.Price.toFixed(2)}</td>
                                <td className="p-4 text-right font-medium text-emerald-500">Rs. {item.DiscountAmount.toFixed(2)}</td>
                                <td className="p-4 text-right font-medium text-slate-500">Rs. {item.TaxAmount.toFixed(2)}</td>
                                <td className="p-4 text-right font-black text-orange-600">Rs. {itemTotal.toFixed(2)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex justify-end border-t-2 border-orange-100 pt-6">
                  <div className="w-full lg:w-80 space-y-3 shrink-0 bg-slate-50 p-6 rounded-2xl border border-slate-100">
                    <div className="flex justify-between text-slate-500 font-bold text-sm">
                      <span>Return Credit</span>
                      <span className="text-rose-600">+ Rs. {(viewReturn.Items || []).reduce((acc, i) => acc + i.RefundAmount, 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 font-bold text-sm">
                      <span>Exchange Debit</span>
                      <span className="text-orange-600">- Rs. {(viewReturn.ExchangeItems || []).reduce((acc, i) => acc + ((i.Price * i.Quantity) + i.TaxAmount - i.DiscountAmount), 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xl font-black text-slate-800 border-t-2 border-slate-200 pt-4 mt-4">
                      <span>Net Settlement</span>
                      <span className={viewReturn.TotalRefundAmount >= 0 ? 'text-rose-600' : 'text-emerald-600'}>
                        Rs. {Math.abs(viewReturn.TotalRefundAmount).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        {showSettings && <POSReturnSettings onClose={() => setShowSettings(false)} />}
      </div>
    );
  }

  // ==========================================
  // RENDER: CREATE/EDIT VIEW
  // ==========================================
  return (
    <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-orange-100 via-slate-50 to-rose-100">
      <div className="absolute top-0 left-0 w-96 h-96 bg-orange-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
      <div className="absolute top-0 right-0 w-96 h-96 bg-rose-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
      <div className="absolute -bottom-8 left-20 w-72 h-72 bg-orange-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

      <div className="max-w-[90rem] mx-auto relative z-10 animate-fade-in-up">
        <button onClick={handleBackToDashboard} className="flex items-center gap-2 font-bold text-orange-600 hover:text-orange-800 transition-colors bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm mb-6">
          <ArrowLeft size={18}/> Back to Dashboard
        </button>

        <div className="bg-white rounded-[2.5rem] shadow-2xl border-2 border-orange-200 overflow-hidden">
          <div className="bg-gradient-to-r from-orange-500 to-rose-600 px-8 py-6 flex justify-between items-center text-white">
            <div>
              <h2 className="text-2xl font-black flex items-center gap-2">
                <CornerUpLeft size={24} />
                {editingReturn ? 'Edit' : 'Create'} Sales Return / Exchange
              </h2>
              <p className="text-white/80 font-bold text-sm mt-1">Process customer returns with automated inventory adjustments.</p>
            </div>
          </div>

          <div className="p-8 space-y-8">
            {/* Step 1: Return Related Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Return No (Auto)</label>
                <input type="text" value={editingReturn ? editingReturn.ReturnNo : `RET-${Date.now().toString().slice(-6)}`} disabled className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-mono text-slate-500 font-bold" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Invoice No <span className="text-rose-500">*</span></label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingReturn ? (editingReturn.InvoiceNo || '') : searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Enter Invoice No..."
                    disabled={!!editingReturn}
                    className={`w-full p-3 rounded-xl border outline-none font-bold transition-colors ${invoice ? 'border-emerald-400 bg-emerald-50 text-emerald-800 ring-4 ring-emerald-500/10' : error ? 'border-rose-400 bg-rose-50' : 'border-orange-200 focus:border-orange-500'}`}
                  />
                  {!editingReturn && (
                    <button
                      type="button"
                      onClick={handleSearchInvoice}
                      disabled={isLoading}
                      className="px-4 py-3 bg-orange-500 text-white rounded-xl font-bold hover:bg-orange-600 disabled:opacity-50"
                    >
                      {isLoading ? '...' : 'Verify'}
                    </button>
                  )}
                </div>
                {invoice && <p className="text-xs text-emerald-600 font-bold mt-2 flex items-center gap-1"><CheckCircle size={14} /> Invoice Verified</p>}
                {error && <p className="text-xs text-rose-500 font-bold mt-2">{error}</p>}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Customer</label>
                <input type="text" value={invoice ? (invoice.customerName || invoice.CustomerName || '') : (editingReturn ? editingReturn.CustomerName : '')} disabled className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-700" placeholder="Auto-fills" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Return Date <span className="text-rose-500">*</span></label>
                <input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className="w-full bg-white border border-orange-200 p-3 rounded-xl font-bold focus:border-orange-500 outline-none" />
              </div>
            </div>

            {/* Step 2: Reason */}
            <div className="w-full">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Reason for Return</label>
              <input type="text" value={returnReason} onChange={e => setReturnReason(e.target.value)} placeholder="e.g. Damaged goods, incorrect items, customer dissatisfaction..." className="w-full bg-white border border-orange-200 p-3 rounded-xl font-bold focus:border-orange-500 outline-none" />
            </div>

            {/* Step 3: Select Items to Return */}
            <div className="border-2 border-rose-200 rounded-2xl overflow-hidden transition-all">
              <div className="bg-rose-50 px-4 py-3 border-b border-rose-200 flex justify-between items-center">
                <h3 className="font-black text-rose-700 flex items-center gap-2"><Undo2 size={18} /> Select Items to Return</h3>
                <span className="text-xs font-bold text-rose-700 bg-rose-100 px-3 py-1 rounded-full">
                  Credit: Rs. {summary.totalReturnValue.toFixed(2)}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left bg-white min-w-[1200px]">
                  <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase tracking-wider">
                    <tr>
                      <th className="p-4">Product</th>
                      <th className="p-4 text-center">Purchased</th>
                      <th className="p-4 text-center">Prev. Returned</th>
                      <th className="p-4 text-center text-emerald-600 font-bold">Available</th>
                      <th className="p-4 text-center bg-rose-100/50 text-rose-700 rounded-t-xl border-x border-t border-rose-200">Return Qty</th>
                      <th className="p-4 text-right">Unit Price</th>
                      <th className="p-4 text-right">Discount</th>
                      <th className="p-4 text-right">Tax (Rs)</th>
                      <th className="p-4 text-right">Refund Amount</th>
                      <th className="p-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {returnCart.length === 0 ? (
                      <tr><td colSpan="10" className="p-8 text-center text-rose-300 font-bold">{(invoice || editingReturn) ? 'Set return quantities above 0 to process.' : 'Verify an invoice to load products.'}</td></tr>
                    ) : (
                      returnCart.map((item, idx) => {
                        const available = item.purchasedQty - item.prevReturnedQty;
                        const disc = item.discountPerUnit * item.returnQuantity;
                        const net = (item.unitPrice * item.returnQuantity) - disc;
                        const tax = net * (item.taxRate / 100);
                        const refundAmt = net + tax;

                        return (
                          <tr key={item.productId} className="hover:bg-rose-50/30">
                            <td className="p-4 font-bold text-slate-800">{item.productName}</td>
                            <td className="p-4 text-center text-slate-500 font-medium">{item.purchasedQty}</td>
                            <td className="p-4 text-center text-slate-500 font-medium">{item.prevReturnedQty}</td>
                            <td className="p-4 text-center text-emerald-600 font-bold bg-emerald-50/30">{available}</td>
                            <td className="p-4 bg-rose-50/30 border-x border-rose-200 flex justify-center">
                              <input
                                type="number"
                                min="0"
                                max={available}
                                value={item.returnQuantity === 0 ? '' : item.returnQuantity}
                                onChange={(e) => updateReturnQty(item.productId, e.target.value)}
                                placeholder="0"
                                className="w-24 text-center p-2 border border-rose-200 rounded-lg outline-none focus:ring-2 focus:ring-rose-500 font-black text-rose-700 bg-white"
                              />
                            </td>
                            <td className="p-4 text-right text-slate-600 font-medium">Rs. {item.unitPrice.toFixed(2)}</td>
                            <td className="p-4 text-right text-emerald-500 font-medium">Rs. {disc.toFixed(2)}</td>
                            <td className="p-4 text-right text-rose-500 font-medium">Rs. {tax.toFixed(2)}</td>
                            <td className="p-4 text-right font-black text-rose-600 text-lg">Rs. {refundAmt.toFixed(2)}</td>
                            <td className="p-4 text-center">
                              <button onClick={() => setReturnCart(p => p.filter(i => i.productId !== item.productId))} className="text-rose-300 hover:text-red-500"><Trash2 size={14}/></button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Step 4: Exchange Section */}
            <div className="border-2 border-orange-200 rounded-2xl overflow-hidden transition-all">
              <div className="bg-orange-50 px-4 py-3 border-b border-orange-200 flex justify-between items-center flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <h3 className="font-black text-orange-700 flex items-center gap-2"><ArrowRightLeft size={18} /> Exchange Items (Give to Customer)</h3>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2 text-orange-400" size={14}/>
                    <input 
                      type="text" placeholder="Search products..." value={exchangeSearch} 
                      onChange={(e) => { setExchangeSearch(e.target.value); setShowExchangeDropdown(true); }}
                      onFocus={() => setShowExchangeDropdown(true)}
                      className="pl-8 pr-3 py-2 text-xs font-bold border border-orange-200 rounded-lg outline-none w-56 bg-white"
                    />
                    {showExchangeDropdown && exchangeSearch.length >= 2 && (
                      <div className="absolute top-full mt-1 bg-white border border-orange-200 rounded-xl shadow-xl z-50 w-72 max-h-60 overflow-y-auto">
                        {exchangeSearchResults.map(p => (
                          <div key={p.productId} onClick={() => addToExchangeCart(p)} className="p-3 hover:bg-orange-50 cursor-pointer text-xs font-bold border-b border-orange-50 flex justify-between items-center transition-colors">
                            <span className="truncate pr-2">{p.productName}</span>
                            <span className="text-orange-600 font-black">Rs.{p.price}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <span className="text-xs font-bold text-orange-700 bg-orange-100 px-3 py-1 rounded-full">
                  Debit: Rs. {summary.totalExchangeValue.toFixed(2)}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left bg-white min-w-[1000px]">
                  <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase tracking-wider">
                    <tr>
                      <th className="p-4">Product</th>
                      <th className="p-4 text-center">Stock</th>
                      <th className="p-4 text-center bg-orange-100/50 text-orange-700 rounded-t-xl border-x border-t border-orange-200">Give Qty</th>
                      <th className="p-4 text-right">Unit Price</th>
                      <th className="p-4 text-right">Discount</th>
                      <th className="p-4 text-right">Tax (Rs)</th>
                      <th className="p-4 text-right">Value</th>
                      <th className="p-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {exchangeCart.length === 0 ? (
                      <tr><td colSpan="8" className="p-8 text-center text-orange-300 font-bold">Search and add products for exchange.</td></tr>
                    ) : (
                      exchangeCart.map((item, idx) => {
                        const disc = item.discountPerUnit * item.quantity;
                        const net = (item.price * item.quantity) - disc;
                        const tax = net * (item.taxRate / 100);
                        const valAmt = net + tax;

                        return (
                          <tr key={item.productId} className="hover:bg-orange-50/30">
                            <td className="p-4 font-bold text-slate-800">{item.productName}</td>
                            <td className="p-4 text-center text-slate-500 font-medium">{item.maxStock}</td>
                            <td className="p-4 bg-orange-50/30 border-x border-orange-200 flex justify-center">
                              <input
                                type="number"
                                min="0"
                                max={item.maxStock}
                                value={item.quantity === 0 ? '' : item.quantity}
                                onChange={(e) => updateExchangeQty(item.productId, e.target.value)}
                                placeholder="0"
                                className="w-24 text-center p-2 border border-orange-200 rounded-lg outline-none focus:ring-2 focus:ring-orange-500 font-black text-orange-700 bg-white"
                              />
                            </td>
                            <td className="p-4 text-right text-slate-600 font-medium">Rs. {item.price.toFixed(2)}</td>
                            <td className="p-4 text-right text-emerald-500 font-medium">Rs. {disc.toFixed(2)}</td>
                            <td className="p-4 text-right text-orange-500 font-medium">Rs. {tax.toFixed(2)}</td>
                            <td className="p-4 text-right font-black text-orange-600 text-lg">Rs. {valAmt.toFixed(2)}</td>
                            <td className="p-4 text-center">
                              <button onClick={() => setExchangeCart(p => p.filter(i => i.productId !== item.productId))} className="text-orange-300 hover:text-red-500"><Trash2 size={14}/></button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Step 5: Summary Bill */}
            <div className="flex justify-end pt-4">
              <div className="w-full max-w-md bg-slate-50 p-6 rounded-3xl border border-slate-200">
                <div className="space-y-3 border-b border-slate-200 pb-4 mb-4">
                  <div className="flex justify-between items-center text-sm font-bold text-slate-600">
                    <span>Return Credit</span>
                    <span className="text-rose-600">+ Rs. {summary.totalReturnValue.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-bold text-slate-600">
                    <span>Exchange Debit</span>
                    <span className="text-orange-600">- Rs. {summary.totalExchangeValue.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-bold text-slate-500">
                    <span>Return Items</span>
                    <span>{summary.totalReturnItems}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-bold text-slate-500">
                    <span>Exchange Items</span>
                    <span>{summary.totalExchangeItems}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-2xl font-black text-slate-800 bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                  <span>Net Settlement</span>
                  <span className={summary.netAmount >= 0 ? 'text-rose-600' : 'text-emerald-600'}>
                    Rs. {Math.abs(summary.netAmount).toFixed(2)}
                  </span>
                </div>
                <p className="text-xs text-slate-400 text-center mt-2 font-bold">
                  {summary.netAmount > 0 ? 'Give Cash To Customer' : summary.netAmount < 0 ? 'Collect Cash From Customer' : 'Even Exchange'}
                </p>

                <button
                  onClick={handleSubmitReturn}
                  disabled={isProcessing || summary.totalReturnItems === 0 && summary.totalExchangeItems === 0}
                  className="w-full mt-6 bg-gradient-to-r from-orange-500 to-rose-600 text-white py-4 rounded-xl font-black text-lg tracking-wide disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 shadow-lg hover:shadow-xl transition-all"
                >
                  {isProcessing ? 'Processing...' : (editingReturn ? 'Update Return' : 'Confirm Return & Update Inventory')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      
    </div>
    
  
  
  
 
  );
}
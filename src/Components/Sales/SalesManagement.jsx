// src/Components/Sales/SalesManagement.jsx
import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ShoppingBag, Search, User, CreditCard, History, Plus,
  Trash2, Clock, RefreshCw, PackageOpen, ChevronRight,
  Calculator, FileText, CheckCircle, Phone, Tag,
  Hash, ShieldCheck, Banknote, Coins, ScanBarcode, Store,
  ArrowUp, ArrowDown, Undo2, Settings
} from 'lucide-react';
import { createSale, getActiveProducts } from '../../services/InvoiceService';
import POSSaleSettings from './POSSaleSettings';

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

export default function SalesManagement() {

  const [showSettings, setShowSettings] = useState(false);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [cart, setCart] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [customer, setCustomer] = useState({ name: '', contact: '' });
  const [cashGiven, setCashGiven] = useState('');

  const [quickInput, setQuickInput] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [quickQty, setQuickQty] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  const qtyInputRef = useRef(null);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setIsRefreshing(true);
    try {
      const response = await getActiveProducts();
      const mappedProducts = response.data
        .filter(p => p.Quantity > 0)
        .map(p => ({
          id: p.PID,
          name: p.Name,
          price: p.RetailPrice,
          stock: p.Quantity,
          barcode: p.Barcode || p.PID.toString(),
          taxRate: p.OutputTax || 0,
          discount: parseFloat(p.Discount) || 0
        }));
      setProducts(mappedProducts);
    } catch (error) {
      console.error("Failed to fetch products", error);
      setProducts([
        { id: 1, name: 'Wireless Mouse Pro', price: 1500, stock: 45, barcode: '1001', taxRate: 8, discount: 50 },
        { id: 2, name: 'Mechanical Keyboard v2', price: 4500, stock: 12, barcode: '1002', taxRate: 8, discount: 0 },
        { id: 3, name: 'Gaming Headset 7.1', price: 3200, stock: 8, barcode: '1003', taxRate: 8, discount: 200 },
        { id: 4, name: 'USB-C Hub 8-in-1', price: 2100, stock: 24, barcode: '1004', taxRate: 0, discount: 0 },
      ]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleClearCart = () => {
    if (window.confirm("Are you sure you want to clear the cart?")) {
      setCart([]);
      setCashGiven('');
      setQuickInput('');
      setSelectedProduct(null);
      setQuickQty('');
    }
  };

  const getAvailableStock = (productId) => {
    const product = products.find(p => p.id === productId);
    if (!product) return 0;
    const cartItem = cart.find(c => c.id === productId);
    const inCartQty = cartItem ? cartItem.quantity : 0;
    return product.stock - inCartQty;
  };

  const addToCart = (product, qtyToAdd = 1) => {
    const available = getAvailableStock(product.id);
    if (qtyToAdd > available) {
      alert(`Only ${available} items left in stock!`);
      return;
    }

    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + qtyToAdd } : item);
      }
      return [...prev, { ...product, quantity: qtyToAdd, currentTaxRate: product.taxRate || 0 }];
    });
  };

  const updateCartItemTax = (productId, newTaxRate) => {
    const rate = parseFloat(newTaxRate) || 0;
    setCart(prev => prev.map(item => item.id === productId ? { ...item, currentTaxRate: rate } : item));
  };

  const updateCartItemQty = (productId, newQty) => {
    const qty = parseInt(newQty) || 1;
    const product = products.find(p => p.id === productId);
    if (qty > product.stock) return alert(`Only ${product.stock} items available!`);
    setCart(prev => prev.map(item => item.id === productId ? { ...item, quantity: qty } : item));
  };

  const updateCartItemDiscount = (productId, newDiscount) => {
    const discountValue = newDiscount === '' ? '' : (parseFloat(newDiscount) || 0);
    setCart(prev => prev.map(item =>
      item.id === productId ? { ...item, discount: discountValue } : item
    ));
  };

  const removeFromCart = (productId) => {
    setCart(prev => prev.filter(item => item.id !== productId));
  };

  const handleQuickInputEnter = (e) => {
    if (e.key === 'Enter') {
      const matchedProd = products.find(p =>
        p.barcode.toLowerCase() === quickInput.toLowerCase() ||
        p.id.toString() === quickInput
      );

      if (matchedProd) {
        setSelectedProduct(matchedProd);
        setShowDropdown(false);
        setQuickQty(1);
        setTimeout(() => qtyInputRef.current?.focus(), 100);
      } else if (quickInputDropwdown.length > 0) {
        setSelectedProduct(quickInputDropwdown[0]);
        setShowDropdown(false);
        setQuickQty(1);
        setTimeout(() => qtyInputRef.current?.focus(), 100);
      } else {
        alert("Product not found");
      }
    }
  };

  const handleQuickQtyEnter = (e) => {
    if (e.key === 'Enter' && selectedProduct) {
      const qty = parseInt(quickQty);
      if (qty > 0) {
        addToCart(selectedProduct, qty);
        setQuickInput('');
        setSelectedProduct(null);
        setQuickQty('');
      }
    }
  };

  const quickInputDropwdown = useMemo(() => {
    if (quickInput.length < 2) return [];
    return products.filter(p => p.name.toLowerCase().includes(quickInput.toLowerCase()));
  }, [quickInput, products]);

  const sortedAndFilteredProducts = useMemo(() => {
    let result = products.filter(p =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.barcode.includes(searchQuery) ||
      p.id.toString().includes(searchQuery)
    );

    result.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [products, searchQuery, sortBy, sortOrder]);

  const grossSubTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalDiscount = cart.reduce((sum, item) => sum + ((item.discount || 0) * item.quantity), 0);
  const netSubTotal = grossSubTotal - totalDiscount;

  const taxAmount = cart.reduce((sum, item) => {
    const netPrice = item.price - (item.discount || 0);
    return sum + ((netPrice * item.quantity) * (item.currentTaxRate / 100));
  }, 0);

  const totalAmount = netSubTotal + taxAmount;
  const changeDue = cashGiven ? parseFloat(cashGiven) - totalAmount : 0;

  const generatePDFInvoice = (invoiceNo) => {
    const doc = new jsPDF();

    doc.setFontSize(26);
    doc.setTextColor(225, 29, 72);
    doc.setFont("helvetica", "bold");
    doc.text("SALES INVOICE", 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text("Dukes Tech Services POS", 14, 28);

    doc.setFontSize(10);
    doc.setTextColor(150, 150, 150);
    doc.text("Invoice No", 140, 20);
    doc.setFontSize(14);
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.text(invoiceNo || `INV-${Date.now().toString().slice(-6)}`, 140, 26);

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 140, 32);

    doc.setDrawColor(255, 228, 230);
    doc.setLineWidth(0.5);
    doc.line(14, 38, 196, 38);

    doc.setFontSize(10);
    doc.setTextColor(225, 29, 72);
    doc.setFont("helvetica", "bold");
    doc.text("BILL TO", 14, 48);

    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.text(customer.name.trim() || 'Walk-in Customer', 14, 55);

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text(`Contact: ${customer.contact.trim() || 'N/A'}`, 14, 61);

    const tableData = cart.map((item, index) => {
      const net = (item.price - (item.discount || 0)) * item.quantity;
      const taxAmt = net * (item.currentTaxRate / 100);
      const gross = net + taxAmt;
      return [
        index + 1,
        item.name,
        item.quantity,
        `Rs. ${item.price.toFixed(2)}`,
        `Rs. ${item.discount ? item.discount.toFixed(2) : '0.00'}`,
        `${item.currentTaxRate}%`,
        `Rs. ${gross.toFixed(2)}`
      ];
    });

    autoTable(doc, {
      startY: 70,
      head: [['#', 'Item Description', 'Qty', 'Unit Price', 'Discount', 'Tax %', 'Total']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [225, 29, 72], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 9, textColor: [50, 50, 50], cellPadding: 3 },
      alternateRowStyles: { fillColor: [255, 241, 242] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        2: { halign: 'center' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'center' },
        6: { halign: 'right', fontStyle: 'bold' }
      }
    });

    let currentY = doc.lastAutoTable.finalY + 10;

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text("Gross Subtotal", 140, currentY);
    doc.setTextColor(30, 41, 59);
    doc.text(`Rs. ${grossSubTotal.toFixed(2)}`, 196, currentY, { align: 'right' });

    currentY += 6;
    doc.setTextColor(100, 100, 100);
    doc.text("Total Discount", 140, currentY);
    doc.setTextColor(16, 185, 129);
    doc.text(`- Rs. ${totalDiscount.toFixed(2)}`, 196, currentY, { align: 'right' });

    currentY += 6;
    doc.setTextColor(100, 100, 100);
    doc.text("Total Tax", 140, currentY);
    doc.setTextColor(30, 41, 59);
    doc.text(`Rs. ${taxAmount.toFixed(2)}`, 196, currentY, { align: 'right' });

    currentY += 8;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(225, 29, 72);
    doc.text("GRAND TOTAL", 140, currentY);
    doc.text(`Rs. ${totalAmount.toFixed(2)}`, 196, currentY, { align: 'right' });

    currentY += 8;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text("Cash Received", 140, currentY);
    doc.setTextColor(16, 185, 129);
    doc.setFont("helvetica", "bold");
    doc.text(`Rs. ${parseFloat(cashGiven || 0).toFixed(2)}`, 196, currentY, { align: 'right' });

    currentY += 6;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text("Change Return", 140, currentY);
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.text(`Rs. ${Math.abs(changeDue).toFixed(2)}`, 196, currentY, { align: 'right' });

    currentY += 15;
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.text("TERMS & CONDITIONS:", 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text("• Amount is non-refundable", 14, currentY + 5);
    doc.text("• Only replacement available with original bill", 14, currentY + 10);
    doc.text("• Replacement within 7 days of purchase", 14, currentY + 15);
    doc.text("• Goods once sold will not be taken back", 14, currentY + 20);

    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.text("Thank you for your business!", 105, 255, { align: 'center' });
    doc.text("Please visit again!", 105, 260, { align: 'center' });

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(150, 150, 150);
    doc.text("============================================================", 105, 265, { align: 'center' });

    doc.setFontSize(10);
    doc.setTextColor(225, 29, 72);
    doc.setFont("helvetica", "bold");
    doc.text("Dukes Tech Services", 105, 270, { align: 'center' });

    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text("Phone: +923097671363", 105, 275, { align: 'center' });
    doc.text("Address: Lahore-54000", 105, 280, { align: 'center' });
    doc.setTextColor(150, 150, 150);
    doc.text("============================================================", 105, 285, { align: 'center' });

    doc.save(`Invoice_${invoiceNo || Date.now()}.pdf`);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return alert('Cart is empty!');

    setIsLoading(true);
    try {
      const payload = {
       customerName: customer.name.trim() || 'Walk-in Customer',
    customerContact: customer.contact.trim() || 'N/A',
    subTotalAmount: grossSubTotal,  // ✅ Use grossSubTotal (BEFORE discount)
    taxAmount: taxAmount,
    totalDiscountAmount: totalDiscount,
    totalAmount: totalAmount,       // netSubTotal + taxAmount
    cashReceived: parseFloat(cashGiven) || 0,
    changeReturn: changeDue > 0 ? changeDue : 0,
        items: cart.map(item => {
          const itemNetPrice = item.price - (item.discount || 0);
          return {
            productId: item.id,
            productName: item.name,
            quantity: item.quantity,
            price: item.price,
            discount: item.discount || 0,
            taxRate: item.currentTaxRate,
            taxAmount: (itemNetPrice * item.quantity) * (item.currentTaxRate / 100),
            total: (itemNetPrice * item.quantity) * (1 + item.currentTaxRate / 100)
          };
        })
      };

      const response = await createSale(payload);
      const invoiceNo = response?.data?.invoiceNo || `INV-${Math.floor(Math.random() * 100000)}`;

      alert(`Sale completed successfully! Invoice: ${invoiceNo} generated.`);

      handleClearCart();
      setCustomer({ name: '', contact: '' });
      fetchProducts();

    } catch (error) {
      console.error(error);
      alert('Failed to complete sale. Check console for details.');
    } finally {
      setIsLoading(false);
    }
  };

  const canPrintDraft = cart.length > 0;

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-rose-100 via-slate-50 to-pink-100 p-4 lg:p-6 font-['Inter',sans-serif] text-slate-800 relative overflow-hidden flex flex-col">

      {/* Animated Background Blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-rose-300 rounded-full mix-blend-multiply filter blur-[80px] opacity-40 animate-blob pointer-events-none"></div>
      <div className="absolute top-[20%] right-[-10%] w-[30%] h-[40%] bg-pink-300 rounded-full mix-blend-multiply filter blur-[80px] opacity-40 animate-blob animation-delay-2000 pointer-events-none"></div>
      <div className="absolute bottom-[-10%] left-[20%] w-[40%] h-[40%] bg-rose-200 rounded-full mix-blend-multiply filter blur-[80px] opacity-40 animate-blob animation-delay-4000 pointer-events-none"></div>

      {/* Header Area */}
      <div className="relative z-10 flex flex-col md:flex-row justify-between items-center mb-6 bg-white/70 backdrop-blur-xl p-4 sm:px-6 rounded-3xl shadow-sm border-2 border-rose-100">
        <div className="w-full md:w-auto mb-4 md:mb-0">
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-rose-600 to-pink-600 flex items-center gap-3">
            <Store size={36} className="text-rose-600" /> Point of Sale
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 text-rose-700 font-bold text-sm bg-white/60 px-4 py-2 rounded-xl border border-rose-100 shadow-sm">
            <Clock size={16} />
            <LiveClock format="timeOnly" />
          </div>

          <button
            onClick={fetchProducts}
            className="p-2.5 rounded-xl font-bold bg-white text-rose-600 hover:bg-rose-50 transition-all border border-rose-200 shadow-sm hover:shadow-md"
            title="Refresh Inventory"
          >
            <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} />
          </button>

          {/* POS Accounting Settings Button */}
          <button 
            onClick={() => setShowSettings(true)}
            className="p-2.5 rounded-xl font-bold bg-white text-rose-600 hover:bg-rose-50 transition-all border border-rose-200 shadow-sm"
            title="POS Accounting Settings"
          >
            <Settings size={20} />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10 flex-1 animate-fade-in-up">

        {/* LEFT: Product Directory (4 Cols) */}
        <div className="lg:col-span-4 flex flex-col h-[75vh]">
          <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] shadow-lg shadow-rose-900/5 border-2 border-rose-200 flex flex-col h-full overflow-hidden">
            <div className="p-5 bg-gradient-to-br from-rose-50/80 to-transparent border-b border-rose-100">
              <h2 className="text-lg font-black mb-4 flex items-center gap-2 text-rose-800">
                <PackageOpen size={20} className="text-rose-600" /> Inventory Directory
              </h2>
              <div className="flex flex-col gap-3">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search by name, ID..."
                    className="w-full pl-11 pr-4 py-3 bg-white border border-rose-200 rounded-2xl focus:ring-2 focus:ring-rose-400 outline-none transition-all shadow-sm font-medium placeholder-slate-400"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <Search className="absolute left-4 top-3.5 text-rose-400" size={18} />
                </div>
                <div className="flex gap-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs font-bold text-slate-600 bg-white border border-rose-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-400 transition-all cursor-pointer"
                  >
                    <option value="name">Sort by Name</option>
                    <option value="price">Sort by Price (Rs)</option>
                    <option value="id">Sort by ID</option>
                  </select>
                  <button
                    onClick={() => setSortOrder(order => order === 'asc' ? 'desc' : 'asc')}
                    className="px-3 py-2 bg-white border border-rose-200 rounded-xl text-rose-500 hover:bg-rose-50 transition-colors flex items-center justify-center shadow-sm"
                    title={`Toggle direction (currently ${sortOrder})`}
                  >
                    {sortOrder === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {sortedAndFilteredProducts.map(product => {
                const availableStock = getAvailableStock(product.id);
                const isOutOfStock = availableStock <= 0;

                return (
                  <div
                    key={product.id}
                    className={`flex justify-between items-center p-3 rounded-2xl border-2 transition-all ${isOutOfStock ? 'bg-slate-50 border-slate-100 opacity-60' : 'bg-white border-rose-100 hover:border-rose-300 hover:shadow-md hover:-translate-y-0.5'}`}
                  >
                    <div className="flex-1 min-w-0 pr-3">
                      <div className="text-[10px] font-black tracking-widest text-rose-400 mb-0.5 uppercase flex items-center gap-1"><Hash size={10} /> ID: {product.barcode}</div>
                      <h3 className="font-bold text-slate-800 text-sm truncate">{product.name}</h3>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="font-black text-rose-600 text-sm flex items-center gap-1"><Tag size={12} /> Rs. {product.price}</span>
                        <span className="text-[11px] font-black text-emerald-700 bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-md shadow-sm flex items-center gap-1">
                          Stock: {availableStock}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => !isOutOfStock && addToCart(product, 1)}
                      disabled={isOutOfStock}
                      className={`p-3 rounded-xl flex items-center justify-center transition-colors shrink-0 ${isOutOfStock ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white shadow-sm'}`}
                    >
                      <Plus size={20} strokeWidth={3} />
                    </button>
                  </div>
                );
              })}
              {sortedAndFilteredProducts.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 opacity-60">
                  <PackageOpen size={48} strokeWidth={1} className="mb-4" />
                  <p className="font-bold text-sm tracking-wide">No items found</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* MIDDLE: Cart Area (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col h-[75vh]">
          <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] shadow-lg shadow-rose-900/5 border-2 border-rose-200 flex flex-col h-full overflow-hidden relative">
            <div className="p-4 bg-rose-50/80 border-b border-rose-100 z-20">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-sm font-black flex items-center gap-2 text-rose-800 uppercase tracking-wider">
                  <ShoppingBag size={18} className="text-rose-600" /> Active Cart
                </h2>
                <button
                  onClick={handleClearCart}
                  disabled={cart.length === 0}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-white text-rose-600 border border-rose-200 hover:bg-rose-600 hover:text-white shadow-sm"
                >
                  <Trash2 size={14} /> Clear Cart
                </button>
              </div>

              <div className="flex gap-2 relative">
                <div className="flex-1 relative">
                  <input
                    type="text"
                    placeholder="Scan Barcode / Search Name [Enter]"
                    value={selectedProduct ? selectedProduct.name : quickInput}
                    onChange={(e) => {
                      setQuickInput(e.target.value);
                      setSelectedProduct(null);
                      setShowDropdown(true);
                    }}
                    onKeyDown={handleQuickInputEnter}
                    className="w-full pl-10 pr-3 py-3 text-sm font-bold bg-white border border-rose-200 rounded-xl focus:ring-2 focus:ring-rose-500 outline-none shadow-sm"
                  />
                  <ScanBarcode className="absolute left-3.5 top-3.5 text-rose-400" size={16} />

                  {showDropdown && quickInput.length >= 2 && !selectedProduct && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-rose-200 rounded-2xl shadow-2xl z-50 max-h-60 overflow-y-auto overflow-hidden">
                      {quickInputDropwdown.map(p => (
                        <div
                          key={p.id}
                          className="p-3 hover:bg-rose-50 cursor-pointer border-b border-slate-50 last:border-0 transition-colors"
                          onClick={() => {
                            setSelectedProduct(p);
                            setShowDropdown(false);
                            setQuickQty(1);
                            setTimeout(() => qtyInputRef.current?.focus(), 100);
                          }}
                        >
                          <div className="font-bold text-slate-800 text-sm">{p.name}</div>
                          <div className="text-[11px] font-bold text-slate-400 flex justify-between mt-1">
                            <span>ID: {p.barcode}</span>
                            <span className="text-rose-600">Rs. {p.price}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <input
                  ref={qtyInputRef}
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={quickQty}
                  onChange={(e) => setQuickQty(e.target.value)}
                  onKeyDown={handleQuickQtyEnter}
                  disabled={!selectedProduct}
                  className="w-20 px-3 py-3 text-sm font-black bg-white border border-rose-200 rounded-xl focus:ring-2 focus:ring-rose-500 outline-none shadow-sm disabled:bg-slate-100 text-center"
                />
                <button
                  onClick={() => handleQuickQtyEnter({ key: 'Enter' })}
                  disabled={!selectedProduct || !quickQty}
                  className="bg-gradient-to-r from-rose-600 to-pink-600 shadow-rose-500/25 text-white p-3 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg transition-all"
                >
                  <ChevronRight size={20} strokeWidth={3} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar bg-white p-2">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-rose-200">
                  <ShoppingBag size={64} strokeWidth={1} className="mb-4" />
                  <p className="text-sm font-black tracking-widest uppercase text-rose-300">Cart is empty</p>
                </div>
              ) : (
                <div className="w-full min-w-[500px]">
                  <div className="grid grid-cols-12 gap-2 px-4 py-3 border-b-2 border-rose-100 text-[10px] font-black uppercase tracking-wider text-rose-500 sticky top-0 bg-white/90 backdrop-blur z-10">
                    <div className="col-span-4">Product</div>
                    <div className="col-span-2 text-center">Qty</div>
                    <div className="col-span-2 text-center">Disc (Rs)</div>
                    <div className="col-span-2 text-center">Tax %</div>
                    <div className="col-span-1 text-right">Total</div>
                    <div className="col-span-1"></div>
                  </div>

                  <div className="p-2 space-y-2">
                    {cart.map((item) => {
                      const netPrice = item.price - (item.discount || 0);
                      const rowTotal = (netPrice * item.quantity) * (1 + item.currentTaxRate / 100);

                      return (
                        <div key={item.id} className="grid grid-cols-12 gap-2 items-center p-3 bg-white rounded-xl border border-rose-100 hover:border-rose-300 hover:shadow-sm group transition-all">
                          <div className="col-span-4 pr-2">
                            <h4 className="text-sm font-bold text-slate-800 leading-tight">{item.name}</h4>
                            <div className="text-[10px] font-bold text-slate-500 mt-1 flex items-center gap-1">
                              <Tag size={10} /> Rs. {item.price.toFixed(2)}
                            </div>
                          </div>
                          <div className="col-span-2 flex justify-center">
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => updateCartItemQty(item.id, e.target.value)}
                              className="w-14 text-center py-1.5 font-bold text-sm bg-rose-50 border border-rose-200 rounded-lg outline-none focus:ring-1 focus:ring-rose-400"
                            />
                          </div>
                          <div className="col-span-2 flex justify-center relative">
                            <input
                              type="number"
                              min="0"
                              value={item.discount === 0 ? '' : item.discount}
                              onChange={(e) => updateCartItemDiscount(item.id, e.target.value)}
                              placeholder="0"
                              className="w-14 text-center py-1.5 font-bold text-sm text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg outline-none focus:ring-1 focus:ring-emerald-400"
                            />
                          </div>
                          <div className="col-span-2 flex justify-center relative">
                            <input
                              type="number"
                              min="0"
                              value={item.currentTaxRate}
                              onChange={(e) => updateCartItemTax(item.id, e.target.value)}
                              className="w-14 text-center py-1.5 font-bold text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg outline-none focus:ring-1 focus:ring-rose-400"
                            />
                          </div>
                          <div className="col-span-1 text-right font-black text-rose-600 text-sm">
                            {rowTotal.toFixed(2)}
                          </div>
                          <div className="col-span-1 flex justify-end">
                            <button
                              onClick={() => removeFromCart(item.id)}
                              className="text-rose-300 hover:text-white hover:bg-rose-500 p-2 rounded-lg transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Bill & Checkout (3 Cols) */}
        <div className="lg:col-span-3 flex flex-col gap-6 h-[75vh]">
          <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] shadow-lg shadow-rose-900/5 border-2 border-rose-200 p-5 shrink-0">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-black flex items-center gap-2 text-rose-800 uppercase tracking-wider">
                <User size={16} className="text-rose-600" /> Customer Details
              </h2>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-100 px-2 py-0.5 rounded-full">Optional</span>
            </div>
            <div className="space-y-3">
              <div className="relative">
                <User className="absolute left-3.5 top-3 text-rose-400" size={16} />
                <input
                  type="text"
                  placeholder="Full Name (Walk-in)"
                  value={customer.name}
                  onChange={e => setCustomer({ ...customer, name: e.target.value })}
                  className="w-full pl-10 pr-4 py-2.5 bg-white font-bold text-sm border border-rose-200 rounded-xl focus:ring-2 focus:ring-rose-500 outline-none shadow-sm placeholder-slate-400"
                />
              </div>
              <div className="relative">
                <Phone className="absolute left-3.5 top-3 text-rose-400" size={16} />
                <input
                  type="tel"
                  maxLength={11}
                  placeholder="Phone Number"
                  value={customer.contact}
                  onChange={e => {
                    const val = e.target.value.replace(/\D/g, '');
                    setCustomer({ ...customer, contact: val });
                  }}
                  className="w-full pl-10 pr-4 py-2.5 bg-white font-bold text-sm border border-rose-200 rounded-xl focus:ring-2 focus:ring-rose-500 outline-none shadow-sm placeholder-slate-400"
                />
              </div>
            </div>
          </div>

          <div className="bg-red-800 text-white rounded-[2rem] shadow-xl border-2 border-orange-400 p-6 flex flex-col flex-1 relative overflow-hidden">
            <div className="absolute top-[-50px] right-[-50px] w-40 h-40 bg-pink-600 rounded-full blur-[60px] opacity-40 pointer-events-none"></div>
            <h2 className="text-sm font-black mb-4 flex items-center gap-2 text-white uppercase tracking-widest relative z-10">
              <Calculator size={16} /> Summary
            </h2>
            <div className="flex-1 space-y-3 relative z-10">
              <div className="flex justify-between text-white text-sm font-medium border-b border-white pb-2">
                <span>Total Items</span>
                <span className="font-bold text-white">{cart.reduce((sum, item) => sum + item.quantity, 0)}</span>
              </div>
              <div className="flex justify-between text-white text-sm font-medium">
                <span>Gross Subtotal</span>
                <span className="font-bold text-white">Rs. {grossSubTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-emerald-300 text-sm font-bold">
                <span>Total Discount</span>
                <span>- Rs. {totalDiscount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-white text-sm font-medium border-b border-rose-800/50 pb-3">
                <span>Total Tax</span>
                <span className="font-bold text-white">Rs. {taxAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-end pt-2">
                <span className="text-sm font-bold text-white">Grand Total</span>
                <span className="text-3xl font-black text-transparent bg-clip-text bg-orange-400">
                  {totalAmount.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="mt-4 relative z-10 space-y-2">
              <label className="text-[10px] uppercase font-bold text-white tracking-wider flex items-center gap-1"><Banknote size={12} /> Cash Received</label>
              <div className="flex items-center bg-white rounded-xl p-1 border border-orange-600 focus-within:border-orange-600 focus-within:ring-1 focus-within:ring-orange-600">
                <span className="px-3 text-red-800 font-black">Rs.</span>
                <input
                  type="number"
                  value={cashGiven}
                  onChange={e => setCashGiven(e.target.value)}
                  className="w-full bg-transparent text-orange-600 focus:outline-none font-bold text-right pr-3 py-2 text-lg"
                  placeholder="0.00"
                />
              </div>
              <div className="flex justify-between text-xs px-1 font-bold mt-2">
                <span className="text-white flex items-center gap-1"><Coins size={12} /> Change Return:</span>
                <span className={changeDue >= 0 ? "text-emerald-400" : "text-pink-500"}>
                  Rs. {Math.abs(changeDue).toFixed(2)} {changeDue < 0 && '(Short)'}
                </span>
              </div>
            </div>

            <div className="flex gap-3 mt-6 relative z-10">
              <button
                onClick={() => generatePDFInvoice('')}
                disabled={!canPrintDraft}
                className="p-3.5 bg-orange-400 hover:bg-orange-400 disabled:opacity-80 disabled:cursor-not-allowed text-white rounded-xl font-bold flex justify-center items-center transition-all border border-orange-400"
                title={!canPrintDraft ? "Add items to print draft" : "Export Draft PDF"}
              >
                <FileText size={20} />
              </button>
              <button
                onClick={handleCheckout}
                disabled={isLoading || cart.length === 0}
                className={`flex-1 text-black py-3.5 rounded-xl font-black flex justify-center items-center gap-2 transition-all ${isLoading || cart.length === 0 ? 'bg-orange-400 text-black border border-orange-400 cursor-not-allowed' : 'bg-orange-400 shadow-rose-500/25 shadow-lg hover:from-rose-500 hover:to-pink-500'}`}
              >
                <CheckCircle size={20} /> {isLoading ? 'Processing...' : 'Complete Sale'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* POS Settings Modal */}
      {showSettings && <POSSaleSettings onClose={() => setShowSettings(false)} />}
    </div>
  );
}
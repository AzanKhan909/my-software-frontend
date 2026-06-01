// src/components/B2BClient/B2BClientManagement.jsx
import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
    RefreshCw, FileText, FileSpreadsheet, Plus, 
    Edit, Trash2, ChevronUp, ChevronDown, X,
    User, Phone, Mail, MapPin, Building, Search,
    Clock, Users, DollarSign, AlertCircle, TrendingUp,
    ChevronLeft, ChevronRight, Eye, Save, ArrowLeft,
    RotateCcw, Calendar, Receipt, Wallet, BadgeCheck, History, Target
} from 'lucide-react';
import { 
    getAllClients, getClientStats, getClientById,
    createClient, updateClient, deleteClient, getClientTransactions
} from '../../services/B2BClientService';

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

const B2BClientManagement = () => {
    const [stats, setStats] = useState({
        totalClients: 0,
        activeClients: 0,
        totalOutstanding: 0,
        totalPurchases: 0,
        totalPaid: 0
    });
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showClientForm, setShowClientForm] = useState(false);
    const [editingClient, setEditingClient] = useState(null);
    const [viewClient, setViewClient] = useState(null);
    const [clientTransactions, setClientTransactions] = useState({ invoices: [], returns: [], payments: [] });
    const [searchQuery, setSearchQuery] = useState('');
    const [isRefreshing, setIsRefreshing] = useState(false);
    
    const [sortField, setSortField] = useState('Name');
    const [sortDirection, setSortDirection] = useState('asc');
    
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        setCurrentPage(1);
    }, [clients.length, searchQuery]);

    const loadData = async () => {
        setIsRefreshing(true);
        setLoading(true);
        try {
            const [statsData, clientsData] = await Promise.all([
                getClientStats(),
                getAllClients()
            ]);
            setStats(statsData);
            setClients(Array.isArray(clientsData) ? clientsData : []);
        } catch (error) {
            console.error('Error loading data:', error);
            setClients([]);
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    };

    const filteredClients = useMemo(() => {
        const query = searchQuery.toLowerCase();
        return clients.filter(client => 
            (client.Name || '').toLowerCase().includes(query) ||
            (client.Phone || '').toLowerCase().includes(query) ||
            (client.Email || '').toLowerCase().includes(query) ||
            (client.Company || '').toLowerCase().includes(query) ||
            (client.City || '').toLowerCase().includes(query)
        );
    }, [clients, searchQuery]);

    const sortedClients = [...filteredClients].sort((a, b) => {
        let aVal = a[sortField] || '';
        let bVal = b[sortField] || '';
        
        if (sortField === 'TotalPurchases' || sortField === 'OutstandingBalance' || sortField === 'TotalPaid') {
            aVal = aVal || 0;
            bVal = bVal || 0;
        }
        
        if (typeof aVal === 'string') {
            return sortDirection === 'asc' 
                ? aVal.localeCompare(bVal)
                : bVal.localeCompare(aVal);
        }
        
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    const totalPages = Math.ceil(sortedClients.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentClients = sortedClients.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => setCurrentPage(pageNumber);
    const handleCreateNew = () => { setEditingClient(null); setShowClientForm(true); };

    const handleEdit = (client) => {
        setEditingClient(client);
        setShowClientForm(true);
    };

    const handleView = async (client) => {
        setLoading(true);
        try {
            const fullClient = await getClientById(client.Id);
            const transactions = await getClientTransactions(client.Id);
            setViewClient(fullClient);
            setClientTransactions(transactions);
        } catch (error) {
            console.error('Error fetching client details:', error);
            alert('Error loading client details');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this client? This action cannot be undone.')) return;
        try {
            await deleteClient(id);
            await loadData();
        } catch (error) {
            alert(error.response?.data?.message || 'Error deleting client');
        }
    };

    const handleSaveClient = async (clientData) => {
        try {
            if (editingClient?.Id) {
                await updateClient(editingClient.Id, clientData);
            } else {
                await createClient(clientData);
            }
            setShowClientForm(false);
            setEditingClient(null);
            await loadData();
        } catch (error) {
            console.error('Error saving client:', error);
            alert('Error saving client: ' + (error.response?.data?.message || error.message));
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
            ? <ChevronUp size={14} className="text-blue-500" /> 
            : <ChevronDown size={14} className="text-blue-500" />;
    };

    const getStatusBadge = (status) => {
        return status === 'Active' 
            ? 'bg-emerald-100 text-emerald-700 border-emerald-200' 
            : 'bg-slate-100 text-slate-700 border-slate-200';
    };

    const exportToExcel = () => {
        if (!filteredClients || filteredClients.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredClients.map(client => ({
            'Name': client.Name || '',
            'Phone': client.Phone || '',
            'Email': client.Email || '',
            'Company': client.Company || '',
            'City': client.City || '',
            'Total Purchases': client.TotalPurchases || 0,
            'Total Paid': client.TotalPaid || 0,
            'Outstanding': client.OutstandingBalance || 0,
            'Invoices': client.InvoiceCount || 0,
            'Returns': client.ReturnCount || 0,
            'Status': client.Status || 'Active'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'B2B Clients');
        XLSX.writeFile(wb, `B2B_Clients_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const exportAllToPDF = () => {
        if (!filteredClients || filteredClients.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(22);
        doc.setTextColor(37, 99, 235);
        doc.text('B2B Clients Report', pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        const tableColumn = ['Name', 'Phone', 'Email', 'Company', 'Purchases', 'Paid', 'Outstanding', 'Status'];
        const tableRows = filteredClients.map(client => [
            client.Name || '',
            client.Phone || '',
            client.Email || '',
            client.Company || '',
            `Rs. ${(client.TotalPurchases || 0).toLocaleString()}`,
            `Rs. ${(client.TotalPaid || 0).toLocaleString()}`,
            `Rs. ${(client.OutstandingBalance || 0).toLocaleString()}`,
            client.Status || 'Active'
        ]);
        autoTable(doc, {
            head: [tableColumn], body: tableRows, startY: 40, theme: 'grid',
            headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [239, 246, 255] }
        });
        doc.save(`B2B_Clients_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    if (viewClient) {
        return (
            <ClientDetailView
                client={viewClient}
                transactions={clientTransactions}
                onBack={() => setViewClient(null)}
                onRefresh={async () => {
                    const fullClient = await getClientById(viewClient.Id);
                    const transactions = await getClientTransactions(viewClient.Id);
                    setViewClient(fullClient);
                    setClientTransactions(transactions);
                }}
            />
        );
    }

    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                {showClientForm ? (
                    <B2BClientForm
                        client={editingClient}
                        onSave={handleSaveClient}
                        onClose={() => { setShowClientForm(false); setEditingClient(null); }}
                    />
                ) : (
                    <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-100 via-slate-50 to-indigo-100 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-96 h-96 bg-blue-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
                        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
                        <div className="absolute -bottom-8 left-20 w-72 h-72 bg-blue-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

                        <div className="absolute top-0 right-0 hidden sm:flex items-center gap-2 text-blue-700 font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20">
                            <Clock size={16} />
                            <LiveClock format="full" />
                        </div>

                        <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">
                            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                                <div>
                                    <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm">
                                        B2B <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-600">Clients</span>
                                    </h1>
                                    <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                                        Manage your B2B customers, track balances, and view transaction history.
                                    </p>
                                </div>
                                <div className="sm:hidden flex items-center gap-2 text-blue-700 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center">
                                    <Clock size={16} />
                                    <LiveClock format="timeOnly" />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-5">
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-blue-400 to-indigo-500 text-white rounded-2xl shadow-inner"><Users size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Clients</p><p className="text-2xl font-black text-slate-800">{stats.totalClients || 0}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-emerald-400 to-teal-500 text-white rounded-2xl shadow-inner"><TrendingUp size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Clients</p><p className="text-2xl font-black text-slate-800">{stats.activeClients || 0}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-purple-400 to-violet-500 text-white rounded-2xl shadow-inner"><DollarSign size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Purchases</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalPurchases || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-green-400 to-emerald-500 text-white rounded-2xl shadow-inner"><DollarSign size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalPaid || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                                </div>
                                <div className="bg-white/80 backdrop-blur-xl px-6 py-5 rounded-[2rem] border border-white shadow-sm flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                                    <div className="p-3.5 bg-gradient-to-br from-amber-400 to-orange-500 text-white rounded-2xl shadow-inner"><AlertCircle size={24} /></div>
                                    <div><p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding</p><p className="text-2xl font-black text-slate-800">Rs. {(stats.totalOutstanding || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p></div>
                                </div>
                            </div>

                            <div className="flex flex-col xl:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-blue-900/5 border border-white">
                                <div className="relative w-full xl:w-96 flex-1">
                                    <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                    <input type="text" placeholder="Search by Name, Phone, Email, Company, or City..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-11 pr-4 py-3.5 bg-white/50 border border-blue-100 rounded-2xl outline-none focus:ring-2 focus:ring-blue-400 text-slate-800 placeholder-slate-400 font-bold transition-all shadow-sm" />
                                </div>
                                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                                    <div className="flex gap-2 w-full sm:w-auto">
                                        <button onClick={loadData} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-blue-600 hover:text-white hover:border-blue-500 hover:bg-blue-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-blue-500/20">
                                            <RefreshCw size={20} className={isRefreshing ? 'animate-spin' : ''} /> <span className="sm:hidden">Refresh</span>
                                        </button>
                                        <button onClick={exportAllToPDF} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-rose-500/20">
                                            <FileText size={20} /> <span className="sm:hidden">PDF</span>
                                        </button>
                                        <button onClick={exportToExcel} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-emerald-500/20">
                                            <FileSpreadsheet size={20} /> <span className="sm:hidden">Excel</span>
                                        </button>
                                    </div>
                                    <button onClick={handleCreateNew} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white px-8 py-3.5 rounded-2xl font-black shadow-lg shadow-blue-500/30 transform hover:-translate-y-1 transition-all duration-300">
                                        <Plus size={22} strokeWidth={2.5} /> Add New Client
                                    </button>
                                </div>
                            </div>

                            <div className="relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br from-blue-400 via-indigo-500 to-blue-600 shadow-2xl">
                                <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                                    <div className="hidden lg:block overflow-x-auto custom-scrollbar">
                                        <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                                            <thead className="text-blue-700 uppercase text-[11px] font-black tracking-[0.15em]">
                                                <tr>
                                                    <th className="p-3 cursor-pointer hover:bg-blue-500/10 transition-colors" onClick={() => handleSort('Name')}><div className="flex items-center gap-2">Client <SortIcon field="Name" /></div></th>
                                                    <th className="p-3 cursor-pointer hover:bg-blue-500/10 transition-colors" onClick={() => handleSort('Phone')}><div className="flex items-center gap-2">Contact <SortIcon field="Phone" /></div></th>
                                                    <th className="p-3 cursor-pointer hover:bg-blue-500/10 transition-colors" onClick={() => handleSort('Company')}><div className="flex items-center gap-2">Company <SortIcon field="Company" /></div></th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-blue-500/10 transition-colors" onClick={() => handleSort('TotalPurchases')}><div className="flex items-center justify-end gap-2">Purchases <SortIcon field="TotalPurchases" /></div></th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-blue-500/10 transition-colors" onClick={() => handleSort('TotalPaid')}><div className="flex items-center justify-end gap-2">Paid <SortIcon field="TotalPaid" /></div></th>
                                                    <th className="p-3 text-right cursor-pointer hover:bg-blue-500/10 transition-colors" onClick={() => handleSort('OutstandingBalance')}><div className="flex items-center justify-end gap-2">Outstanding <SortIcon field="OutstandingBalance" /></div></th>
                                                    <th className="p-3 text-center cursor-pointer hover:bg-blue-500/10 transition-colors" onClick={() => handleSort('Status')}><div className="flex items-center justify-center gap-2">Status <SortIcon field="Status" /></div></th>
                                                    <th className="p-3 text-center">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {currentClients.length === 0 ? (
                                                    <tr><td colSpan="8" className="p-20 text-center"><div className="inline-block p-8 rounded-full bg-blue-50 text-blue-300"><Users size={80} /></div><p className="text-black font-bold tracking-widest uppercase text-sm mt-4">No clients found</p></td></tr>
                                                ) : (
                                                    currentClients.map((client) => (
                                                        <tr key={client.Id} className="group/row bg-white hover:bg-blue-50/40 shadow-sm border border-slate-100 transition-all duration-300">
                                                            <td className="p-3 rounded-l-2xl">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-500 to-indigo-500 flex items-center justify-center text-white font-black shadow-md group-hover/row:scale-110 transition-transform shrink-0">
                                                                        <User className="w-5 h-5" />
                                                                    </div>
                                                                    <div>
                                                                        <button 
                                                                            onClick={() => handleView(client)}
                                                                            className="block text-sm font-extrabold text-black hover:text-blue-600 hover:underline transition-colors text-left"
                                                                        >
                                                                            {client.Name}
                                                                        </button>
                                                                        <span className="block text-xs text-slate-500">{client.City || '-'}</span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="p-3">
                                                                <div className="space-y-0.5">
                                                                    <div className="flex items-center gap-1.5 text-sm text-slate-700"><Phone size={14} className="text-blue-500"/> {client.Phone}</div>
                                                                    {client.Email && <div className="flex items-center gap-1.5 text-xs text-slate-500"><Mail size={12} /> {client.Email}</div>}
                                                                </div>
                                                            </td>
                                                            <td className="p-3">
                                                                <div className="flex items-center gap-1.5 text-sm text-slate-700">
                                                                    <Building size={14} className="text-blue-500" />
                                                                    <span>{client.Company || '-'}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className="text-sm font-bold text-slate-800">Rs. {(client.TotalPurchases || 0).toLocaleString('en-IN')}</div>
                                                                <div className="text-[10px] text-slate-400">{client.InvoiceCount || 0} invoices</div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className="text-sm font-bold text-emerald-600">Rs. {(client.TotalPaid || 0).toLocaleString('en-IN')}</div>
                                                            </td>
                                                            <td className="p-3 text-right">
                                                                <div className={`text-sm font-bold ${(client.OutstandingBalance || 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                                                    Rs. {(client.OutstandingBalance || 0).toLocaleString('en-IN')}
                                                                </div>
                                                                {client.ReturnCount > 0 && <div className="text-[10px] text-orange-500">{client.ReturnCount} returns</div>}
                                                            </td>
                                                            <td className="p-3 text-center">
                                                                <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black inline-block shadow-sm whitespace-nowrap border ${getStatusBadge(client.Status)}`}>
                                                                    {client.Status || 'Active'}
                                                                </span>
                                                            </td>
                                                            <td className="p-3 rounded-r-2xl text-center">
                                                                <div className="flex justify-center gap-1.5">
                                                                    <button onClick={() => handleView(client)} title="View Client" className="p-2 bg-slate-50 text-slate-600 rounded-lg hover:bg-slate-600 hover:text-white transition-colors"><Eye className="w-4 h-4"/></button>
                                                                    <button onClick={() => handleEdit(client)} title="Edit Client" className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-600 hover:text-white transition-colors"><Edit className="w-4 h-4"/></button>
                                                                    <button onClick={() => handleDelete(client.Id)} title="Delete Client" className="p-2 bg-rose-50 text-rose-500 rounded-lg hover:bg-rose-600 hover:text-white transition-colors"><Trash2 className="w-4 h-4"/></button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mobile View */}
                                    <div className="lg:hidden p-4 space-y-4">
                                        {currentClients.length === 0 ? (
                                            <div className="p-20 text-center"><Users size={80} className="mx-auto text-blue-300 mb-4" /><p className="text-black font-bold">No clients found</p></div>
                                        ) : (
                                            currentClients.map((client) => (
                                                <div key={client.Id} className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-lg space-y-4">
                                                    <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
                                                        <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-blue-500 to-indigo-500 flex items-center justify-center text-white shadow-lg shrink-0"><User className="w-6 h-6" /></div>
                                                        <div className="flex-1">
                                                            <button 
                                                                onClick={() => handleView(client)}
                                                                className="font-extrabold text-slate-800 text-base hover:text-blue-600 hover:underline text-left"
                                                            >
                                                                {client.Name}
                                                            </button>
                                                            <p className="text-xs text-slate-500">{client.Phone}</p>
                                                        </div>
                                                        <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black border ${getStatusBadge(client.Status)}`}>{client.Status}</span>
                                                    </div>
                                                    <div className="grid grid-cols-3 gap-2 text-sm bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                        <div className="space-y-1"><p className="text-[9px] uppercase font-black text-slate-400">Purchases</p><p className="font-black text-slate-800">Rs. {(client.TotalPurchases || 0).toLocaleString('en-IN')}</p></div>
                                                        <div className="space-y-1 text-center border-x border-slate-200"><p className="text-[9px] uppercase font-black text-slate-400">Paid</p><p className="font-black text-emerald-600">Rs. {(client.TotalPaid || 0).toLocaleString('en-IN')}</p></div>
                                                        <div className="space-y-1 text-right"><p className="text-[9px] uppercase font-black text-slate-400">Outstanding</p><p className={`font-black ${(client.OutstandingBalance || 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>Rs. {(client.OutstandingBalance || 0).toLocaleString('en-IN')}</p></div>
                                                    </div>
                                                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-50">
                                                        <button onClick={() => handleView(client)} className="flex justify-center p-2.5 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-600 hover:text-white"><Eye className="w-5 h-5"/></button>
                                                        <button onClick={() => handleEdit(client)} className="flex justify-center p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white"><Edit className="w-5 h-5"/></button>
                                                        <button onClick={() => handleDelete(client.Id)} className="flex justify-center p-2.5 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-600 hover:text-white"><Trash2 className="w-5 h-5"/></button>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>

                                    {totalPages > 1 && (
                                        <div className="flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t border-blue-50 bg-white/50 gap-4">
                                            <span className="text-sm text-slate-500 font-medium">Showing <span className="font-bold text-blue-700">{indexOfFirstItem + 1}</span> to <span className="font-bold text-blue-700">{Math.min(indexOfLastItem, sortedClients.length)}</span> of <span className="font-bold text-blue-700">{sortedClients.length}</span> entries</span>
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1} className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"><ChevronLeft size={20} /></button>
                                                <div className="hidden sm:flex gap-1">{Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                                    <button key={number} onClick={() => handlePageChange(number)} className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${currentPage === number ? 'bg-gradient-to-tr from-blue-500 to-indigo-500 text-white shadow-md shadow-blue-500/30' : 'text-slate-600 hover:bg-blue-50 hover:text-blue-600'}`}>{number}</button>
                                                ))}</div>
                                                <span className="sm:hidden text-sm font-bold text-blue-700 px-2">Page {currentPage} / {totalPages}</span>
                                                <button onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages} className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"><ChevronRight size={20} /></button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

// ==========================================
// REDESIGNED CLIENT DETAIL VIEW - MODERN & ATTRACTIVE
// ==========================================
const ClientDetailView = ({ client, transactions, onBack, onRefresh }) => {
    const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
    const [invoiceSortField, setInvoiceSortField] = useState('Date');
    const [invoiceSortDirection, setInvoiceSortDirection] = useState('desc');
    const [isRefreshing, setIsRefreshing] = useState(false);
    
    // New state for returns tab
    const [activeTab, setActiveTab] = useState('invoices');
    const [returnSearchQuery, setReturnSearchQuery] = useState('');

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await onRefresh();
        setIsRefreshing(false);
    };

    const handleInvoiceSort = (field) => {
        if (invoiceSortField === field) {
            setInvoiceSortDirection(invoiceSortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setInvoiceSortField(field);
            setInvoiceSortDirection('asc');
        }
    };

    const InvoiceSortIcon = ({ field }) => {
        if (invoiceSortField !== field) return null;
        return invoiceSortDirection === 'asc' 
            ? <ChevronUp size={14} className="text-indigo-500" /> 
            : <ChevronDown size={14} className="text-indigo-500" />;
    };

    // Filter invoices
    const filteredInvoices = useMemo(() => {
        const query = invoiceSearchQuery.toLowerCase();
        return (transactions.invoices || []).filter(inv => 
            (inv.Number || '').toLowerCase().includes(query) ||
            (inv.Status || '').toLowerCase().includes(query)
        );
    }, [transactions.invoices, invoiceSearchQuery]);

    // Sort invoices
    const sortedInvoices = [...filteredInvoices].sort((a, b) => {
        let aVal = a[invoiceSortField] || '';
        let bVal = b[invoiceSortField] || '';
        
        if (invoiceSortField === 'Date') {
            aVal = new Date(aVal).getTime();
            bVal = new Date(bVal).getTime();
        }
        if (invoiceSortField === 'Amount' || invoiceSortField === 'Paid' || invoiceSortField === 'Balance') {
            aVal = aVal || 0;
            bVal = bVal || 0;
        }
        
        if (typeof aVal === 'string') {
            return invoiceSortDirection === 'asc' 
                ? aVal.localeCompare(bVal)
                : bVal.localeCompare(aVal);
        }
        
        return invoiceSortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    // Filter returns
    const filteredReturns = useMemo(() => {
        const query = returnSearchQuery.toLowerCase();
        return (transactions.returns || []).filter(ret => 
            (ret.Number || '').toLowerCase().includes(query) ||
            (ret.Reason || '').toLowerCase().includes(query) ||
            (ret.Status || '').toLowerCase().includes(query)
        );
    }, [transactions.returns, returnSearchQuery]);

    // Check if an invoice has returns
    const hasReturns = (invoiceNumber) => {
        return (transactions.returns || []).some(r => r.Number === invoiceNumber);
    };

    // Export client invoices to PDF
    const exportClientInvoicesToPDF = () => {
        if (!filteredInvoices || filteredInvoices.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(22);
        doc.setTextColor(79, 70, 229);
        doc.text(`${client.Name} - Invoice History`, pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        const tableColumn = ['Invoice #', 'Date', 'Amount', 'Paid', 'Balance', 'Status'];
        const tableRows = filteredInvoices.map(inv => {
            const hasReturn = hasReturns(inv.Number);
            return [
                inv.Number || '',
                new Date(inv.Date).toLocaleDateString(),
                `Rs. ${(inv.Amount || 0).toLocaleString()}`,
                `Rs. ${(inv.Paid || 0).toLocaleString()}`,
                `Rs. ${(inv.Balance || 0).toLocaleString()}`,
                hasReturn ? 'Return' : (inv.Status || 'Pending')
            ];
        });
        autoTable(doc, {
            head: [tableColumn], body: tableRows, startY: 40, theme: 'grid',
            headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [238, 242, 255] }
        });
        doc.save(`${client.Name}_Invoices_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    // Export client invoices to Excel
    const exportClientInvoicesToExcel = () => {
        if (!filteredInvoices || filteredInvoices.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredInvoices.map(inv => ({
            'Invoice #': inv.Number || '',
            'Date': new Date(inv.Date).toLocaleDateString(),
            'Amount': inv.Amount || 0,
            'Paid': inv.Paid || 0,
            'Balance': inv.Balance || 0,
            'Status': hasReturns(inv.Number) ? 'Return' : (inv.Status || 'Pending')
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Invoices');
        XLSX.writeFile(wb, `${client.Name}_Invoices_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    // Export returns to PDF
    const exportReturnsToPDF = () => {
        if (!filteredReturns || filteredReturns.length === 0) {
            alert('No data to export!');
            return;
        }
        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFontSize(22);
        doc.setTextColor(79, 70, 229);
        doc.text(`${client.Name} - Return History`, pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(11);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, 30, { align: 'center' });
        const tableColumn = ['Return #', 'Invoice #', 'Date', 'Reason', 'Amount', 'Status'];
        const tableRows = filteredReturns.map(ret => [
            ret.Number || 'N/A',
            ret.InvoiceNumber || 'N/A',
            ret.Date ? new Date(ret.Date).toLocaleDateString() : 'N/A',
            ret.Reason || '',
            `Rs. ${(ret.Amount || 0).toLocaleString()}`,
            ret.Status || 'Pending'
        ]);
        autoTable(doc, {
            head: [tableColumn], body: tableRows, startY: 40, theme: 'grid',
            headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [238, 242, 255] }
        });
        doc.save(`${client.Name}_Returns_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    // Export returns to Excel
    const exportReturnsToExcel = () => {
        if (!filteredReturns || filteredReturns.length === 0) {
            alert('No data to export!');
            return;
        }
        const exportData = filteredReturns.map(ret => ({
            'Return #': ret.Number || 'N/A',
            'Invoice #': ret.InvoiceNumber || 'N/A',
            'Date': ret.Date ? new Date(ret.Date).toLocaleDateString() : 'N/A',
            'Reason': ret.Reason || '',
            'Amount': ret.Amount || 0,
            'Status': ret.Status || 'Pending'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Returns');
        XLSX.writeFile(wb, `${client.Name}_Returns_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const getInvoiceStatusBadge = (status, hasReturn) => {
        if (hasReturn) return 'bg-red-100 text-red-700 border-red-200';
        if (status === 'Paid') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
        if (status === 'Partial') return 'bg-amber-100 text-amber-700 border-amber-200';
        if (status === 'Overdue') return 'bg-rose-100 text-rose-700 border-rose-200';
        return 'bg-slate-100 text-slate-700 border-slate-200';
    };

    const getReturnStatusBadge = (status) => {
        if (status === 'Completed') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
        if (status === 'Pending') return 'bg-amber-100 text-amber-700 border-amber-200';
        if (status === 'Rejected') return 'bg-rose-100 text-rose-700 border-rose-200';
        return 'bg-slate-100 text-slate-700 border-slate-200';
    };

    return (
        <div className="h-full font-['Inter',sans-serif] flex flex-col">
            <div className="flex-1 overflow-auto">
                <div className="min-h-full py-8 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-indigo-50 via-white to-blue-50 relative overflow-hidden">
                    {/* Animated Background Blobs */}
                    <div className="absolute top-0 left-0 w-96 h-96 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
                    <div className="absolute top-0 right-0 w-96 h-96 bg-blue-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
                    <div className="absolute -bottom-8 left-20 w-72 h-72 bg-indigo-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-4000 pointer-events-none"></div>

                    <div className="max-w-7xl mx-auto relative z-10 space-y-6 animate-fade-in-up">
                        {/* Back Button & Actions */}
                        <div className="flex justify-between items-center">
                            <button 
                                onClick={onBack}
                                className="flex items-center gap-2 px-4 py-2.5 bg-white/80 backdrop-blur-sm border border-indigo-200 text-indigo-700 font-bold rounded-xl hover:bg-indigo-50 hover:border-indigo-300 shadow-sm transition-all"
                            >
                                <ArrowLeft size={18} /> Back to Client List
                            </button>
                            <button 
                                onClick={handleRefresh}
                                className="p-2.5 bg-white/80 backdrop-blur-sm border border-indigo-200 text-indigo-600 rounded-xl hover:bg-indigo-50 transition-all shadow-sm"
                                title="Refresh"
                            >
                                <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
                            </button>
                        </div>

                        {/* Client Profile Header Card */}
                        <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 rounded-[2.5rem] p-6 sm:p-8 shadow-xl shadow-indigo-500/20">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                <div className="flex items-center gap-5">
                                    <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white shadow-lg">
                                        <User size={40} className="sm:w-12 sm:h-12" />
                                    </div>
                                    <div>
                                        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">{client.Name}</h1>
                                        <div className="flex flex-wrap items-center gap-3 mt-2">
                                            <span className="flex items-center gap-1.5 text-indigo-100 text-sm"><Phone size={14} /> {client.Phone}</span>
                                            {client.Email && <span className="flex items-center gap-1.5 text-indigo-100 text-sm"><Mail size={14} /> {client.Email}</span>}
                                            {client.City && <span className="flex items-center gap-1.5 text-indigo-100 text-sm"><MapPin size={14} /> {client.City}</span>}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className={`text-xs uppercase tracking-wider px-4 py-2 rounded-full font-black border backdrop-blur-sm ${client.Status === 'Active' ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30' : 'bg-slate-500/20 text-slate-200 border-slate-400/30'}`}>
                                        {client.Status || 'Active'}
                                    </span>
                                </div>
                            </div>
                            
                            {/* Company Info */}
                            {(client.Company || client.Address) && (
                                <div className="mt-6 pt-5 border-t border-white/20 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {client.Company && (
                                        <div className="flex items-start gap-3">
                                            <Building size={18} className="text-indigo-200 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-indigo-200 text-xs uppercase tracking-wider">Company</p>
                                                <p className="text-white font-medium">{client.Company}</p>
                                            </div>
                                        </div>
                                    )}
                                    {client.Address && (
                                        <div className="flex items-start gap-3">
                                            <MapPin size={18} className="text-indigo-200 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-indigo-200 text-xs uppercase tracking-wider">Address</p>
                                                <p className="text-white font-medium">{client.Address}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Financial Stats Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-indigo-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-blue-500 rounded-xl text-white shadow-md">
                                        <Target size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Purchases</span>
                                </div>
                                <p className="text-2xl font-black text-slate-800">Rs. {(client.TotalPurchases || 0).toLocaleString('en-IN')}</p>
                                <p className="text-xs text-slate-400 mt-1">{client.InvoiceCount || 0} invoices</p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-emerald-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl text-white shadow-md">
                                        <Wallet size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</span>
                                </div>
                                <p className="text-2xl font-black text-emerald-600">Rs. {(client.TotalPaid || 0).toLocaleString('en-IN')}</p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-amber-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl text-white shadow-md">
                                        <AlertCircle size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Outstanding</span>
                                </div>
                                <p className={`text-2xl font-black ${(client.OutstandingBalance || 0) > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                                    Rs. {(client.OutstandingBalance || 0).toLocaleString('en-IN')}
                                </p>
                            </div>
                            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-5 border border-purple-100 shadow-lg hover:shadow-xl transition-all">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2.5 bg-gradient-to-br from-purple-500 to-violet-500 rounded-xl text-white shadow-md">
                                        <History size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Returns</span>
                                </div>
                                <p className="text-2xl font-black text-slate-800">{client.ReturnCount || 0}</p>
                                <p className="text-xs text-slate-400 mt-1">return transactions</p>
                            </div>
                        </div>

                        {/* Transaction Summary Bar */}
                        <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 border border-indigo-100 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-6">
                                <div className="flex items-center gap-2">
                                    <Receipt size={18} className="text-indigo-500" />
                                    <span className="text-sm text-slate-600">Last Transaction:</span>
                                    <span className="font-bold text-slate-800">
                                        {client.LastTransactionDate ? new Date(client.LastTransactionDate).toLocaleDateString('en-GB') : 'No transactions'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <BadgeCheck size={18} className="text-emerald-500" />
                                    <span className="text-sm text-slate-600">Member Since:</span>
                                    <span className="font-bold text-slate-800">
                                        {client.CreatedAt ? new Date(client.CreatedAt).toLocaleDateString('en-GB') : '-'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
                            <button
                                onClick={() => setActiveTab('invoices')}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                                    activeTab === 'invoices'
                                        ? 'bg-white text-indigo-700 shadow-sm'
                                        : 'text-slate-500 hover:text-slate-700'
                                }`}
                            >
                                <Receipt size={16} /> Invoices ({(transactions.invoices || []).length})
                            </button>
                            <button
                                onClick={() => setActiveTab('returns')}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                                    activeTab === 'returns'
                                        ? 'bg-white text-indigo-700 shadow-sm'
                                        : 'text-slate-500 hover:text-slate-700'
                                }`}
                            >
                                <RotateCcw size={16} /> Returns ({(transactions.returns || []).length})
                            </button>
                        </div>

                        {/* Invoices Table Section */}
                        {activeTab === 'invoices' && (
                            <div className="space-y-4">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                                        <Receipt size={20} className="text-indigo-600" />
                                        Invoice History
                                    </h3>
                                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                                        <div className="relative w-full sm:w-64">
                                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-indigo-400" />
                                            <input 
                                                type="text" 
                                                placeholder="Search invoices..." 
                                                value={invoiceSearchQuery}
                                                onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                                                className="w-full pl-9 pr-4 py-2.5 bg-white border border-indigo-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-400 text-sm shadow-sm"
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={exportClientInvoicesToPDF} className="flex items-center gap-1.5 bg-white border border-slate-200 text-rose-600 hover:bg-rose-50 px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm">
                                                <FileText size={16} /> PDF
                                            </button>
                                            <button onClick={exportClientInvoicesToExcel} className="flex items-center gap-1.5 bg-white border border-slate-200 text-emerald-600 hover:bg-emerald-50 px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm">
                                                <FileSpreadsheet size={16} /> Excel
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Invoices Table */}
                                <div className="relative group p-1 rounded-[2rem] bg-gradient-to-br from-indigo-400 via-blue-500 to-indigo-600 shadow-xl">
                                    <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] overflow-hidden border border-white/20">
                                        <div className="overflow-x-auto custom-scrollbar">
                                            <table className="w-full text-left border-separate border-spacing-y-3 px-6 py-4">
                                                <thead className="text-indigo-700 uppercase text-[11px] font-black tracking-[0.15em]">
                                                    <tr>
                                                        <th className="p-3 cursor-pointer hover:bg-indigo-50 transition-colors rounded-l-xl" onClick={() => handleInvoiceSort('Number')}>
                                                            <div className="flex items-center gap-2">Invoice # <InvoiceSortIcon field="Number" /></div>
                                                        </th>
                                                        <th className="p-3 cursor-pointer hover:bg-indigo-50 transition-colors" onClick={() => handleInvoiceSort('Date')}>
                                                            <div className="flex items-center gap-2">Date <InvoiceSortIcon field="Date" /></div>
                                                        </th>
                                                        <th className="p-3 text-right cursor-pointer hover:bg-indigo-50 transition-colors" onClick={() => handleInvoiceSort('Amount')}>
                                                            <div className="flex items-center justify-end gap-2">Amount <InvoiceSortIcon field="Amount" /></div>
                                                        </th>
                                                        <th className="p-3 text-right cursor-pointer hover:bg-indigo-50 transition-colors" onClick={() => handleInvoiceSort('Paid')}>
                                                            <div className="flex items-center justify-end gap-2">Paid <InvoiceSortIcon field="Paid" /></div>
                                                        </th>
                                                        <th className="p-3 text-right cursor-pointer hover:bg-indigo-50 transition-colors" onClick={() => handleInvoiceSort('Balance')}>
                                                            <div className="flex items-center justify-end gap-2">Balance <InvoiceSortIcon field="Balance" /></div>
                                                        </th>
                                                        <th className="p-3 text-center cursor-pointer hover:bg-indigo-50 transition-colors rounded-r-xl" onClick={() => handleInvoiceSort('Status')}>
                                                            <div className="flex items-center justify-center gap-2">Status <InvoiceSortIcon field="Status" /></div>
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {sortedInvoices.length === 0 ? (
                                                        <tr>
                                                            <td colSpan="6" className="p-12 text-center">
                                                                <Receipt size={48} className="mx-auto mb-3 text-indigo-200" />
                                                                <p className="text-slate-500 font-medium">No invoices found for this client</p>
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        sortedInvoices.map((inv, idx) => {
                                                            const hasReturn = hasReturns(inv.Number);
                                                            return (
                                                                <tr key={idx} className={`bg-white hover:bg-indigo-50/40 shadow-sm border border-slate-100 transition-all duration-300 ${
                                                                    hasReturn ? 'ring-1 ring-red-300 bg-red-50/30' : ''
                                                                }`}>
                                                                    <td className="p-3 rounded-l-xl">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="font-mono text-sm font-bold text-slate-700">{inv.Number}</span>
                                                                            {hasReturn && (
                                                                                <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                                                                                    <RotateCcw size={10} /> Return
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                    <td className="p-3 text-sm text-slate-600">
                                                                        <div className="flex items-center gap-1.5">
                                                                            <Calendar size={14} className="text-indigo-400" />
                                                                            {new Date(inv.Date).toLocaleDateString('en-GB')}
                                                                        </div>
                                                                    </td>
                                                                    <td className="p-3 text-right font-medium text-slate-800">Rs. {inv.Amount.toLocaleString()}</td>
                                                                    <td className="p-3 text-right font-medium text-emerald-600">Rs. {inv.Paid.toLocaleString()}</td>
                                                                    <td className="p-3 text-right font-medium text-rose-600">Rs. {inv.Balance.toLocaleString()}</td>
                                                                    <td className="p-3 text-center rounded-r-xl">
                                                                        <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black inline-block shadow-sm whitespace-nowrap border ${getInvoiceStatusBadge(inv.Status, hasReturn)}`}>
                                                                            {hasReturn ? 'Return' : inv.Status}
                                                                        </span>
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
                        )}

                        {/* Returns Table Section */}
                        {activeTab === 'returns' && (
                            <div className="space-y-4">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                                        <RotateCcw size={20} className="text-indigo-600" />
                                        Return History
                                    </h3>
                                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                                        <div className="relative w-full sm:w-64">
                                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-indigo-400" />
                                            <input 
                                                type="text" 
                                                placeholder="Search returns..." 
                                                value={returnSearchQuery}
                                                onChange={(e) => setReturnSearchQuery(e.target.value)}
                                                className="w-full pl-9 pr-4 py-2.5 bg-white border border-indigo-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-400 text-sm shadow-sm"
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={exportReturnsToPDF} className="flex items-center gap-1.5 bg-white border border-slate-200 text-rose-600 hover:bg-rose-50 px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm">
                                                <FileText size={16} /> PDF
                                            </button>
                                            <button onClick={exportReturnsToExcel} className="flex items-center gap-1.5 bg-white border border-slate-200 text-emerald-600 hover:bg-emerald-50 px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm">
                                                <FileSpreadsheet size={16} /> Excel
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Returns Table */}
                                <div className="relative group p-1 rounded-[2rem] bg-gradient-to-br from-indigo-400 via-blue-500 to-indigo-600 shadow-xl">
                                    <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] overflow-hidden border border-white/20">
                                        <div className="overflow-x-auto custom-scrollbar">
                                            <table className="w-full text-left border-separate border-spacing-y-3 px-6 py-4">
                                                <thead className="text-indigo-700 uppercase text-[11px] font-black tracking-[0.15em]">
                                                    <tr>
                                                        <th className="p-3 rounded-l-xl">Return #</th>
                                                        <th className="p-3">Invoice #</th>
                                                        <th className="p-3">Date</th>
                                                        <th className="p-3">Reason</th>
                                                        <th className="p-3 text-right">Amount</th>
                                                        <th className="p-3 text-center rounded-r-xl">Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {filteredReturns.length === 0 ? (
                                                        <tr>
                                                            <td colSpan="6" className="p-12 text-center">
                                                                <RotateCcw size={48} className="mx-auto mb-3 text-indigo-200" />
                                                                <p className="text-slate-500 font-medium">No returns found for this client</p>
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        filteredReturns.map((ret, idx) => (
                                                            <tr key={idx} className="bg-white hover:bg-indigo-50/40 shadow-sm border border-slate-100 transition-all duration-300">
                                                                <td className="p-3 rounded-l-xl">
                                                                    <span className="font-mono text-sm font-bold text-slate-700">{ret.Number || 'N/A'}</span>
                                                                </td>
                                                                <td className="p-3">
                                                                    <span className="font-mono text-sm text-slate-600">{ret.InvoiceNumber || 'N/A'}</span>
                                                                </td>
                                                                <td className="p-3 text-sm text-slate-600">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <Calendar size={14} className="text-indigo-400" />
                                                                        {ret.Date ? new Date(ret.Date).toLocaleDateString('en-GB') : 'N/A'}
                                                                    </div>
                                                                </td>
                                                                <td className="p-3">
                                                                    <span className="text-sm text-slate-600 max-w-[200px] truncate block">
                                                                        {ret.Reason || '-'}
                                                                    </span>
                                                                </td>
                                                                <td className="p-3 text-right font-medium text-rose-600">
                                                                    Rs. {(ret.Amount || 0).toLocaleString()}
                                                                </td>
                                                                <td className="p-3 text-center rounded-r-xl">
                                                                    <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-black inline-block shadow-sm whitespace-nowrap border ${getReturnStatusBadge(ret.Status)}`}>
                                                                        {ret.Status || 'Pending'}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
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

// B2BClientForm Component
const B2BClientForm = ({ client, onSave, onClose }) => {
    const [formData, setFormData] = useState({
        Name: client?.Name || '',
        Phone: client?.Phone || '',
        Email: client?.Email || '',
        Address: client?.Address || '',
        City: client?.City || '',
        Company: client?.Company || '',
        Status: client?.Status || 'Active'
    });

    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!formData.Name || !formData.Phone) {
            alert('Name and Phone are required!');
            return;
        }
        
        if (formData.Phone.length !== 11) {
            alert('Phone number must be exactly 11 digits!');
            return;
        }
        
        setIsSubmitting(true);
        try {
            await onSave(formData);
        } finally {
            setIsSubmitting(false);
        }
    };

    const inputClasses = "w-full px-4 py-3 bg-white border border-blue-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 text-slate-800 font-medium transition-all shadow-sm";
    const labelClasses = "block text-xs font-bold text-blue-700 uppercase tracking-wider mb-1.5 ml-1";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm font-['Inter',sans-serif]">
            <div className="bg-white rounded-[2.5rem] w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl border border-blue-200">
                <div className="bg-gradient-to-r from-blue-500 to-indigo-500 px-8 py-5 flex justify-between items-center">
                    <div>
                        <h2 className="text-2xl font-black text-white flex items-center gap-3">
                            <User size={28} />
                            {client ? 'Edit Client' : 'Add New Client'}
                        </h2>
                        <p className="text-blue-50 text-sm font-medium mt-0.5 ml-11">
                            {client ? 'Update client information' : 'Add a new B2B customer'}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2.5 hover:bg-white/20 rounded-xl transition-colors">
                        <X size={24} className="text-white" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-8 overflow-y-auto max-h-[calc(90vh-100px)] bg-gradient-to-b from-white to-blue-50/30">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
                        <div>
                            <label className={labelClasses}>Name <span className="text-rose-500">*</span></label>
                            <div className="relative">
                                <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                <input type="text" value={formData.Name} onChange={(e) => setFormData({...formData, Name: e.target.value})} placeholder="Client name" required className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>Phone <span className="text-rose-500">*</span> (11 digits)</label>
                            <div className="relative">
                                <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                <input type="tel" value={formData.Phone} onChange={(e) => { const val = e.target.value.replace(/\D/g, '').slice(0, 11); setFormData({...formData, Phone: val}); }} placeholder="03XXXXXXXXX" required maxLength={11} className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>Email</label>
                            <div className="relative">
                                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                <input type="email" value={formData.Email} onChange={(e) => setFormData({...formData, Email: e.target.value})} placeholder="client@example.com" className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>City</label>
                            <div className="relative">
                                <MapPin size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                <input type="text" value={formData.City} onChange={(e) => setFormData({...formData, City: e.target.value})} placeholder="City" className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>Company</label>
                            <div className="relative">
                                <Building size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
                                <input type="text" value={formData.Company} onChange={(e) => setFormData({...formData, Company: e.target.value})} placeholder="Company name" className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                        <div>
                            <label className={labelClasses}>Status</label>
                            <select value={formData.Status} onChange={(e) => setFormData({...formData, Status: e.target.value})} className={inputClasses}>
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>
                        <div className="md:col-span-2">
                            <label className={labelClasses}>Address</label>
                            <div className="relative">
                                <MapPin size={18} className="absolute left-4 top-4 text-blue-500" />
                                <textarea value={formData.Address} onChange={(e) => setFormData({...formData, Address: e.target.value})} placeholder="Full address" rows={2} className={`${inputClasses} pl-12`} />
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-4 mt-6 pt-4 border-t-2 border-blue-100">
                        <button type="button" onClick={onClose} className="px-8 py-3.5 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all shadow-sm">Cancel</button>
                        <button type="submit" disabled={isSubmitting} className="px-8 py-3.5 bg-gradient-to-r from-blue-500 to-indigo-500 text-white font-black rounded-xl hover:from-blue-600 hover:to-indigo-600 shadow-lg shadow-blue-500/30 transition-all flex items-center gap-3 disabled:opacity-50">
                            <Save size={20} /> {client ? 'Update Client' : 'Save Client'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default B2BClientManagement;
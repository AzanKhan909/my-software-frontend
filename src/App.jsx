// src/App.jsx
import React, { useState, useEffect } from 'react';
import AuthService from './services/AuthService';
import LoginPage from './Components/Login/LoginPage';

// Import our dedicated components
import EmployeeManagement from './Components/Employee/EmployeeManagement';

import DailyAttendanceSheet from './Components/Attendance/DailyAttendanceSheet';
import PurchaseManagement from './Components/Purchases/PurchaseManagement';
import PurchaseReturnDashboard from './Components/Purchases/PurchaseReturnDashboard';
import B2BPurchaseManagement from './Components/Purchases/B2BPurchaseManagement';
import B2BPurchaseReturnDashboard from './Components/Purchases/B2BPurchaseReturnDashboard';
import Supplier from './Components/Purchases/Supplier';
import InventoryManagement from './Components/InventoryManage/InventoryManagement';
import Financials from './Components/Financials/Financials';
import SalesManagement from './Components/Sales/SalesManagement';
import SalesReturnManagement from './Components/Sales/SalesReturnManagement';
import InvoiceHistory from './Components/Sales/InvoiceHistory';
import B2BSaleManagement from './Components/Sales/B2BSalesDashboard';
import B2BSaleReturnManagement from './Components/Sales/B2BSaleReturnDashboard';
import B2BClientManagement from './Components/Sales/B2BClientManagement';
import AboutDukesTech from './Components/AboutDukesTech';


// Importing Heroicons
import {
    UsersIcon,
    ChartBarSquareIcon,
    ShoppingCartIcon,
    Bars3Icon,
    XMarkIcon,
    CubeIcon,
    BanknotesIcon,
    ChevronDownIcon,
    ShoppingBagIcon,
    ReceiptRefundIcon,
    TruckIcon,
    ComputerDesktopIcon,
    BriefcaseIcon,
    ArrowUturnLeftIcon,
    UserGroupIcon,
    QuestionMarkCircleIcon,
    ClockIcon,
    ShieldCheckIcon,
    Cog6ToothIcon,
    InformationCircleIcon,
    ServerStackIcon,
    DocumentTextIcon,
    BuildingStorefrontIcon,
    UserIcon,
    CalendarDaysIcon,
    ArrowRightOnRectangleIcon
} from '@heroicons/react/24/outline';

function App() {
    // ✅ FIX: Initialize state synchronously using a callback function.
    // This reads localStorage instantly on load, completely eliminating the login screen flash.
    const [isAuthenticated, setIsAuthenticated] = useState(() => AuthService.isAuthenticated());
    const [currentUser, setCurrentUser] = useState(() => AuthService.getCurrentUser());

    // You can keep this useEffect to handle cross-tab token expiries
    useEffect(() => {
        const user = AuthService.getCurrentUser();
        if (user && AuthService.isAuthenticated()) {
            setIsAuthenticated(true);
            setCurrentUser(user);
        } else {
            setIsAuthenticated(false);
            setCurrentUser(null);
        }
    }, []);

    const handleLoginSuccess = (response) => {
        console.log("handleLoginSuccess called with:", response); // ✅ DEBUG
        setIsAuthenticated(true);
        setCurrentUser(response);
    }

    // ✅ LOGOUT HANDLER
    const handleLogout = () => {
        AuthService.logout();
        setIsAuthenticated(false);
        setCurrentUser(null);
    };

    const queryParams = new URLSearchParams(window.location.search);
    const initialMenu = queryParams.get('menu') || 'employee';
    const initialTab = queryParams.get('tab') ||
        (initialMenu === 'purchase' ? 'purchases' : 
         initialMenu === 'sale' ? 'pos' : 
         initialMenu === 'employee' ? 'employees' : '');

    const [activeMenu, setActiveMenu] = useState(initialMenu);
    const [activeTab, setActiveTab] = useState(initialTab);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const [expandedMenus, setExpandedMenus] = useState({
        [initialMenu]: true
    });

    // Set CSS variable for scrollbar color based on active module
    useEffect(() => {
        const root = document.documentElement;

        // Remove all scrollbar color classes
        root.classList.remove(
            'scrollbar-emerald',
            'scrollbar-orange',
            'scrollbar-violet',
            'scrollbar-blue',
            'scrollbar-rose',
            'scrollbar-cyan',
            'scrollbar-amber',
            'scrollbar-indigo',
            'scrollbar-gray',
            'scrollbar-sky'
        );

        // Add the appropriate class based on active menu
        if (activeMenu === 'purchase') {
            root.classList.add('scrollbar-orange');
        } else if (activeMenu === 'inventory') {
            root.classList.add('scrollbar-violet');
        } else if (activeMenu === 'financials') {
            root.classList.add('scrollbar-blue');
        } else if (activeMenu === 'sale') {
            root.classList.add('scrollbar-rose');
        } else if (activeMenu === 'crm') {
            root.classList.add('scrollbar-cyan');
        } else if (activeMenu === 'faq') {
            root.classList.add('scrollbar-amber');
        } else if (activeMenu === 'attendance') {
            root.classList.add('scrollbar-indigo');
        } else if (activeMenu === 'admin') {
            root.classList.add('scrollbar-gray');
        } else if (activeMenu === 'settings') {
            root.classList.add('scrollbar-sky');
        } else if (activeMenu === 'employee') {
            root.classList.add('scrollbar-emerald');
        } else {
            root.classList.add('scrollbar-emerald');
        }
    }, [activeMenu]);

    useEffect(() => {
        const handlePopState = () => {
            const params = new URLSearchParams(window.location.search);
            const m = params.get('menu') || 'employee';
            const t = params.get('tab') ||
                (m === 'purchase' ? 'purchases' : 
                 m === 'sale' ? 'pos' : 
                 m === 'employee' ? 'employees' : '');

            setActiveMenu(m);
            setActiveTab(t);
            setExpandedMenus(prev => ({ ...prev, [m]: true }));
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    const menuItems = [
        {
            name: 'HR Payroll',
            id: 'employee',
            icon: UsersIcon,
            subItems: [
                { name: 'Employees', tabId: 'employees', icon: UserIcon },
                { name: 'Attendance', tabId: 'attendance', icon: CalendarDaysIcon }
            ]
        },
        {
            name: 'Purchase Management',
            id: 'purchase',
            icon: ShoppingCartIcon,
            subItems: [
                { name: 'Inventory Purchase', tabId: 'purchases', icon: ShoppingBagIcon },
                { name: 'Inventory Return', tabId: 'purchase-returns', icon: ReceiptRefundIcon },
                { name: 'B2B Purchase', tabId: 'b2b-purchase', icon: BuildingStorefrontIcon },
                { name: 'B2B Purchase Return', tabId: 'b2b-purchase-return', icon: ArrowUturnLeftIcon },
                { name: 'Suppliers', tabId: 'suppliers', icon: TruckIcon }
            ]
        },
        { name: 'Inventory Management', id: 'inventory', icon: CubeIcon },
        { name: 'Financials', id: 'financials', icon: BanknotesIcon },
        {
            name: 'Sale Management',
            id: 'sale',
            icon: ChartBarSquareIcon,
            subItems: [
                { name: 'Point of Sale', tabId: 'pos', icon: ComputerDesktopIcon },
                { name: 'Point of Sale Return', tabId: 'sales-return', icon: ArrowUturnLeftIcon },
                { name: 'Point of Sale History', tabId: 'history', icon: DocumentTextIcon },
                { name: 'B2B Sales Invoices', tabId: 'b2b', icon: BriefcaseIcon },
                { name: 'B2B Sales Returns', tabId: 'b2breturns', icon: ArrowUturnLeftIcon },
                { name: 'B2B Clients', tabId: 'b2bclients', icon: UsersIcon }
            ]
        },
        { name: 'About Dukes Tech', id: 'about', icon: InformationCircleIcon },
        { name: 'CRM', id: 'crm', icon: UserGroupIcon },
        { name: 'FAQ', id: 'faq', icon: QuestionMarkCircleIcon },
        { name: 'Admin', id: 'admin', icon: ShieldCheckIcon },
        { name: 'Settings', id: 'settings', icon: Cog6ToothIcon },
        { name: 'System', id: 'system', icon: ServerStackIcon }
    ];

    const handleMenuClick = (e, menuId, tabId = null) => {
        e.preventDefault();

        const clickedMenu = menuItems.find(m => m.id === menuId);
        const hasSubItems = clickedMenu && clickedMenu.subItems && clickedMenu.subItems.length > 0;

        // SPECIAL HANDLING: Financials always opens main dashboard
        if (menuId === 'financials') {
            setActiveMenu('financials');
            setActiveTab('');
            setIsSidebarOpen(false);
            setExpandedMenus({});
            window.history.pushState(null, '', '?menu=financials');
            return;
        }

        if (hasSubItems) {
            if (!tabId) {
                setExpandedMenus(prev => {
                    return prev[menuId] ? {} : { [menuId]: true };
                });

                if (activeMenu !== menuId) {
                    const firstTab = clickedMenu.subItems[0].tabId;
                    setActiveMenu(menuId);
                    setActiveTab(firstTab);
                    window.history.pushState(null, '', `?menu=${menuId}&tab=${firstTab}`);
                }
                return;
            } else {
                setActiveMenu(menuId);
                setActiveTab(tabId);
                window.history.pushState(null, '', `?menu=${menuId}&tab=${tabId}`);
                if (window.innerWidth < 768) setIsSidebarOpen(false);
                return;
            }
        }

        setActiveMenu(menuId);
        setActiveTab('');
        setIsSidebarOpen(false);
        setExpandedMenus({});
        window.history.pushState(null, '', `?menu=${menuId}`);
    };

    const activeMenuItem = menuItems.find(m => m.id === activeMenu);
    const ActiveMenuIcon = activeMenuItem?.icon;

    const isPurchase = activeMenu === 'purchase';
    const isInventory = activeMenu === 'inventory';
    const isEmployee = activeMenu === 'employee';
    const isFinancials = activeMenu === 'financials';
    const isSale = activeMenu === 'sale';
    const isCRM = activeMenu === 'crm';
    const isFAQ = activeMenu === 'faq';
    const isAttendance = activeMenu === 'attendance';
    const isAdmin = activeMenu === 'admin';
    const isSettings = activeMenu === 'settings';
    const isAbout = activeMenu === 'about';
    const isSystem = activeMenu === 'system';

    // Get dynamic gradient color for header
    const getHeaderGradient = () => {
        if (isPurchase) return 'from-orange-500 to-amber-500';
        if (isInventory) return 'from-violet-600 to-fuchsia-600';
        if (isFinancials) return 'from-blue-600 to-indigo-600';
        if (isSale) return 'from-rose-600 to-pink-600';
        if (isCRM) return 'from-cyan-600 to-blue-600';
        if (isFAQ) return 'from-amber-500 to-yellow-500';
        if (isAttendance) return 'from-indigo-600 to-purple-600';
        if (isAdmin) return 'from-gray-700 to-slate-700';
        if (isSettings) return 'from-sky-600 to-cyan-600';
        if (isAbout) return 'from-blue-500 to-cyan-500';
        if (isSystem) return 'from-slate-700 to-gray-700';
        return 'from-emerald-500 to-teal-500';
    };

    // Get text color for POS SYSTEM
    const getPosTextColor = () => {
        if (isPurchase) return 'text-orange-400';
        if (isInventory) return 'text-violet-400';
        if (isFinancials) return 'text-blue-400';
        if (isSale) return 'text-rose-400';
        if (isCRM) return 'text-cyan-400';
        if (isFAQ) return 'text-amber-400';
        if (isAttendance) return 'text-indigo-400';
        if (isAdmin) return 'text-gray-400';
        if (isSettings) return 'text-sky-400';
        if (isAbout) return 'text-blue-400';
        if (isSystem) return 'text-slate-400';
        return 'text-emerald-400';
    };

    // Get background color for main content area
    const getBackgroundColor = () => {
        if (isPurchase) return 'bg-orange-50/30';
        if (isInventory) return 'bg-violet-50/30';
        if (isFinancials) return 'bg-blue-50/30';
        if (isSale) return 'bg-rose-50/30';
        if (isCRM) return 'bg-cyan-50/30';
        if (isFAQ) return 'bg-amber-50/30';
        if (isAttendance) return 'bg-indigo-50/30';
        if (isAdmin) return 'bg-gray-50/30';
        if (isSettings) return 'bg-sky-50/30';
        if (isAbout) return 'bg-transparent';
        if (isSystem) return 'bg-slate-50/30';
        return 'bg-slate-50';
    };

    // ✅ IF NOT AUTHENTICATED, SHOW LOGIN PAGE
    if (!isAuthenticated) {
        return <LoginPage onLoginSuccess={handleLoginSuccess} />;
    }

    return (
        <div className={`flex h-screen font-['Inter',sans-serif] overflow-hidden transition-colors duration-500 ${getBackgroundColor()}`}>

            {/* Mobile Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-20 md:hidden transition-opacity"
                    onClick={() => setIsSidebarOpen(false)}
                ></div>
            )}

            {/* Sidebar */}
            <div className={`fixed inset-y-0 left-0 z-30 w-72 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 transition-transform duration-300 ease-in-out transform
                ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
                md:relative md:translate-x-0`}
            >
                <div className="p-5 border-b border-slate-800/50 flex justify-between items-center">
                    <div>
                        <span className={`text-4xl font-black tracking-widest transition-colors duration-500 ${getPosTextColor()}`}>
                            DEXO
                        </span>
                        <span className="text-[13px] font-bold tracking-widest text-slate-400 block uppercase mt-1">
                            Smart Business Engine
                        </span>
                    </div>
                    <button className="md:hidden text-slate-400 hover:text-white transition-colors" onClick={() => setIsSidebarOpen(false)}>
                        <XMarkIcon className="w-7 h-7" />
                    </button>
                </div>

                {/* ✅ USER INFO IN SIDEBAR */}
                <div className="px-5 py-3 border-b border-slate-800/30 bg-slate-800/30">
                    <p className="text-white text-sm font-bold truncate">{currentUser?.fullName}</p>
                    <p className="text-slate-400 text-xs truncate">{currentUser?.businessName}</p>
                </div>

                {/* Scrollable Menu Container */}
                <div className="flex-1 relative overflow-hidden">
                    {/* Gradient fade indicators */}
                    <div className="absolute top-0 left-0 right-0 h-8 bg-gradient-to-b from-slate-900 to-transparent pointer-events-none z-10"></div>
                    <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-slate-900 to-transparent pointer-events-none z-10"></div>

                    {/* Scrollable Menu */}
                    <ul className="h-full px-4 py-8 space-y-3 overflow-y-auto sidebar-scrollbar">
                        {menuItems.map((item) => {
                            const isActive = activeMenu === item.id;
                            const isExpanded = expandedMenus[item.id];
                            const Icon = item.icon;

                            let activeStyles = 'from-emerald-500 to-teal-500 shadow-emerald-500/25';
                            if (item.id === 'purchase') activeStyles = 'from-orange-500 to-amber-500 shadow-orange-500/25';
                            if (item.id === 'inventory') activeStyles = 'from-violet-600 to-fuchsia-600 shadow-violet-500/25';
                            if (item.id === 'financials') activeStyles = 'from-blue-600 to-indigo-600 shadow-blue-500/25';
                            if (item.id === 'sale') activeStyles = 'from-rose-600 to-pink-600 shadow-rose-500/25';
                            if (item.id === 'crm') activeStyles = 'from-cyan-600 to-blue-600 shadow-cyan-500/25';
                            if (item.id === 'faq') activeStyles = 'from-amber-500 to-yellow-500 shadow-amber-500/25';
                            if (item.id === 'attendance') activeStyles = 'from-indigo-600 to-purple-600 shadow-indigo-500/25';
                            if (item.id === 'admin') activeStyles = 'from-gray-700 to-slate-700 shadow-gray-500/25';
                            if (item.id === 'settings') activeStyles = 'from-sky-600 to-cyan-600 shadow-sky-500/25';
                            if (item.id === 'about') activeStyles = 'from-blue-500 to-cyan-500 shadow-blue-500/25';
                            if (item.id === 'system') activeStyles = 'from-slate-700 to-gray-700 shadow-slate-500/25';

                            let hoverTextColor = 'hover:text-emerald-300';
                            if (item.id === 'purchase') hoverTextColor = 'hover:text-orange-300';
                            if (item.id === 'inventory') hoverTextColor = 'hover:text-violet-300';
                            if (item.id === 'financials') hoverTextColor = 'hover:text-blue-300';
                            if (item.id === 'sale') hoverTextColor = 'hover:text-rose-300';
                            if (item.id === 'crm') hoverTextColor = 'hover:text-cyan-300';
                            if (item.id === 'faq') hoverTextColor = 'hover:text-amber-300';
                            if (item.id === 'attendance') hoverTextColor = 'hover:text-indigo-300';
                            if (item.id === 'admin') hoverTextColor = 'hover:text-gray-300';
                            if (item.id === 'settings') hoverTextColor = 'hover:text-sky-300';
                            if (item.id === 'about') hoverTextColor = 'hover:text-blue-300';
                            if (item.id === 'system') hoverTextColor = 'hover:text-slate-300';

                            let iconHoverColor = 'text-emerald-400';
                            if (item.id === 'purchase') iconHoverColor = 'text-orange-400';
                            if (item.id === 'inventory') iconHoverColor = 'text-violet-400';
                            if (item.id === 'financials') iconHoverColor = 'text-blue-400';
                            if (item.id === 'sale') iconHoverColor = 'text-rose-300';
                            if (item.id === 'crm') iconHoverColor = 'text-cyan-400';
                            if (item.id === 'faq') iconHoverColor = 'text-amber-400';
                            if (item.id === 'attendance') iconHoverColor = 'text-indigo-400';
                            if (item.id === 'admin') iconHoverColor = 'text-gray-400';
                            if (item.id === 'settings') iconHoverColor = 'text-sky-400';
                            if (item.id === 'about') iconHoverColor = 'text-blue-400';
                            if (item.id === 'system') iconHoverColor = 'text-slate-400';

                            return (
                                <li key={item.id} className="flex flex-col">
                                    <a
                                        href={`?menu=${item.id}${item.subItems ? '&tab=' + item.subItems[0].tabId : ''}`}
                                        onClick={(e) => handleMenuClick(e, item.id)}
                                        className={`flex items-center gap-4 px-4 py-3.5 rounded-2xl cursor-pointer transition-all duration-300 group
                                            ${isActive
                                                ? `bg-gradient-to-r ${activeStyles} text-white shadow-lg font-bold`
                                                : `hover:bg-slate-800/50 text-slate-400 font-semibold ${hoverTextColor}`}`}
                                    >
                                        <Icon className={`w-6 h-6 transition-colors
                                            ${isActive ? 'text-white' : `text-slate-500 group-hover:${iconHoverColor}`}`} />
                                        <span className="text-sm tracking-wide flex-1">{item.name}</span>

                                        {item.subItems && (
                                            <ChevronDownIcon
                                                className={`w-4 h-4 transition-transform duration-300 ${isExpanded ? 'rotate-180 text-white' : 'text-slate-500 group-hover:text-white'}`}
                                            />
                                        )}
                                    </a>

                                    {item.subItems && (
                                        <div className={`grid transition-all duration-300 ease-in-out ${isExpanded ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0 mt-0'}`}>
                                            <div className="overflow-hidden">
                                                <ul className="ml-4 space-y-1 border-l-2 border-slate-800 pl-2">
                                                    {item.subItems.map((sub) => {
                                                        const isSubActive = isActive && activeTab === sub.tabId;
                                                        const SubIcon = sub.icon;

                                                        let activeSubBg = 'bg-emerald-500/20';
                                                        let activeSubText = 'text-emerald-400';
                                                        let activeSubBorder = 'border-emerald-500/30';

                                                        if (item.id === 'purchase') {
                                                            activeSubBg = 'bg-orange-500/20';
                                                            activeSubText = 'text-orange-400';
                                                            activeSubBorder = 'border-orange-500/30';
                                                        }

                                                        if (item.id === 'sale') {
                                                            activeSubBg = 'bg-rose-500/20';
                                                            activeSubText = 'text-rose-400';
                                                            activeSubBorder = 'border-rose-500/30';
                                                        }

                                                        if (item.id === 'employee') {
                                                            activeSubBg = 'bg-emerald-500/20';
                                                            activeSubText = 'text-emerald-400';
                                                            activeSubBorder = 'border-emerald-500/30';
                                                        }

                                                        return (
                                                            <li key={sub.tabId}>
                                                                <a
                                                                    href={`?menu=${item.id}&tab=${sub.tabId}`}
                                                                    onClick={(e) => handleMenuClick(e, item.id, sub.tabId)}
                                                                    className={`block px-4 py-2.5 rounded-xl text-sm transition-all duration-300 font-medium
                                                                        ${isSubActive
                                                                            ? `${activeSubBg} ${activeSubText} font-bold border ${activeSubBorder}`
                                                                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}
                                                                >
                                                                    <div className="flex items-center gap-3">
                                                                        <SubIcon className={`w-4 h-4 transition-colors ${isSubActive ? activeSubText : 'text-slate-500'}`} />
                                                                        {sub.name}
                                                                    </div>
                                                                </a>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            </div>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </div>

                {/* ✅ LOGOUT BUTTON AT BOTTOM OF SIDEBAR */}
                <div className="p-4 border-t border-slate-800/50">
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-300 font-semibold text-sm"
                    >
                        <ArrowRightOnRectangleIcon className="w-5 h-5" />
                        Logout
                    </button>
                </div>
            </div>

            {/* Main Content Wrapper */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">

                <div className={`absolute top-0 right-0 w-[500px] h-[500px] rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/3 transition-colors duration-1000
                    ${isPurchase ? 'bg-orange-400/10' : isInventory ? 'bg-violet-400/10' : isFinancials ? 'bg-blue-400/10' : isSale ? 'bg-rose-400/10' : isCRM ? 'bg-cyan-400/10' : isFAQ ? 'bg-amber-400/10' : isAttendance ? 'bg-indigo-400/10' : isAdmin ? 'bg-gray-400/10' : isSettings ? 'bg-sky-400/10' : isAbout ? 'bg-blue-400/10' : isSystem ? 'bg-slate-400/10' : 'bg-teal-400/5'}`}></div>

                {/* Mobile Header */}
                <div className="md:hidden bg-white/80 backdrop-blur-md border-b border-slate-200 text-slate-800 p-4 flex justify-between items-center z-10">
                    <div className="flex flex-col">
                        <span className={`text-xl font-black tracking-widest leading-none bg-clip-text text-transparent bg-gradient-to-r ${getHeaderGradient()}`}>
                            DEXO
                        </span>
                        <span className="text-[9px] font-bold tracking-widest text-slate-500 uppercase mt-1">
                            Smart Business Engine
                        </span>
                    </div>
                    <button onClick={() => setIsSidebarOpen(true)} className="text-slate-600 focus:outline-none p-1 bg-slate-100 rounded-lg">
                        <Bars3Icon className="w-6 h-6" />
                    </button>
                </div>

                {/* Content Area */}
                <div className={`flex-1 overflow-y-auto z-10 main-scrollbar ${isInventory || isEmployee || isPurchase || isFinancials || isSale || isCRM || isFAQ || isAttendance || isAdmin || isSettings || isAbout || isSystem ? 'p-0' : 'p-4 sm:p-6 lg:p-10'}`}>

                    <div className={`mx-auto w-full h-full ${isInventory || isEmployee || isPurchase || isFinancials || isSale || isCRM || isFAQ || isAttendance || isAdmin || isSettings || isAbout || isSystem ? 'max-w-none' : 'max-w-[1400px]'}`}>

                        {/* HR Payroll Module */}
                        {activeMenu === 'employee' && activeTab === 'employees' && (
                            <div className="animate-fade-in-up h-full">
                                <EmployeeManagement />
                            </div>
                        )}

                       {activeMenu === 'employee' && activeTab === 'attendance' && (
                            <div className="animate-fade-in-up h-full">
                                <DailyAttendanceSheet />
                            </div>
                        )}

                        {/* Purchase Module */}
                        {activeMenu === 'purchase' && (
                            <div className="animate-fade-in-up h-full">
                                {activeTab === 'purchases' && <PurchaseManagement />}
                                {activeTab === 'purchase-returns' && <PurchaseReturnDashboard />}
                                {activeTab === 'b2b-purchase' && <B2BPurchaseManagement />}
                                {activeTab === 'b2b-purchase-return' && <B2BPurchaseReturnDashboard />}
                                {activeTab === 'suppliers' && <Supplier />}
                            </div>
                        )}

                        {activeMenu === 'inventory' && (
                            <div className="animate-fade-in-up h-full">
                                <InventoryManagement />
                            </div>
                        )}

                        {activeMenu === 'financials' && (
                            <div className="animate-fade-in-up h-full">
                                <Financials key={Date.now()} />
                            </div>
                        )}

                        {/* Sale Module - Point of Sale (New Sale) */}
                        {activeMenu === 'sale' && activeTab === 'pos' && (
                            <div className="animate-fade-in-up h-full">
                                <SalesManagement />
                            </div>
                        )}

                        {/* Sale Module - Point of Sale Return */}
                        {activeMenu === 'sale' && activeTab === 'sales-return' && (
                            <div className="animate-fade-in-up h-full">
                                <SalesReturnManagement />
                            </div>
                        )}

                        {/* Sale Module - Point of Sale History */}
                        {activeMenu === 'sale' && activeTab === 'history' && (
                            <div className="animate-fade-in-up h-full">
                                <InvoiceHistory />
                            </div>
                        )}

                        {activeMenu === 'sale' && activeTab === 'b2b' && (
                            <div className="animate-fade-in-up h-full">
                                <B2BSaleManagement />
                            </div>
                        )}

                        {activeMenu === 'sale' && activeTab === 'b2breturns' && (
                            <div className="animate-fade-in-up h-full">
                                <B2BSaleReturnManagement />
                            </div>
                        )}

                        {activeMenu === 'sale' && activeTab === 'b2bclients' && (
                            <div className="animate-fade-in-up h-full">
                                <B2BClientManagement />
                            </div>
                        )}

                        {activeMenu === 'about' && (
                            <div className="animate-fade-in-up h-full">
                                <AboutDukesTech />
                            </div>
                        )}

                        {/* Placeholder for modules without content */}
                        {activeMenu !== 'employee' && activeMenu !== 'purchase' && activeMenu !== 'inventory' && activeMenu !== 'financials' && activeMenu !== 'sale' && activeMenu !== 'about' && (
                            <div className="flex flex-col items-center justify-center h-full min-h-[60vh] text-center px-4">
                                <div className="inline-block p-8 rounded-[3rem] bg-slate-100/50 border border-slate-200 mb-6">
                                    {ActiveMenuIcon && <ActiveMenuIcon className="w-20 h-20 text-slate-300" />}
                                </div>
                                <h2 className="text-3xl font-black text-slate-800 capitalize tracking-tight mb-2">
                                    {activeMenuItem?.name} Module
                                </h2>
                                <p className="text-slate-400 font-bold uppercase tracking-widest text-sm mt-2">
                                    Development in Progress...
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default App;
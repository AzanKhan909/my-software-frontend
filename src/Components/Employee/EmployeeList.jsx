// src/Components/EmployeeList.jsx
import React, { useState, useEffect } from 'react';
import { 
    PencilSquareIcon, 
    TrashIcon, 
    IdentificationIcon, 
    EnvelopeIcon, 
    PhoneIcon,
    MapPinIcon,
    EyeIcon,
    DocumentArrowDownIcon,
    ChevronLeftIcon,   
    ChevronRightIcon,
    ChevronUpIcon,
    ChevronDownIcon
} from '@heroicons/react/24/outline';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const EmployeeList = ({ employees, onEdit, onDelete, onView }) => {

    // --- PAGINATION & SORTING STATE ---
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10; 
    
    // Default sort by Name A-Z
    const [sortConfig, setSortConfig] = useState({ key: 'Name', direction: 'asc' });

    // Reset to page 1 whenever the employees list changes
    useEffect(() => {
        setCurrentPage(1);
    }, [employees.length]);

    // --- SORTING LOGIC ---
    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    // Create a sorted copy of the employees array BEFORE pagination
    const sortedEmployees = [...employees].sort((a, b) => {
        if (!sortConfig.key) return 0;

        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        // Handle Dates (Timeline sorts by Date of Joining)
        if (sortConfig.key === 'DOJ') {
            aValue = new Date(a.DOJ || 0).getTime();
            bValue = new Date(b.DOJ || 0).getTime();
        } 
        // Handle Numbers (Salary)
        else if (sortConfig.key === 'Salary') {
            aValue = parseFloat(a.Salary) || 0;
            bValue = parseFloat(b.Salary) || 0;
        }
        // Handle Strings (Name, Email, CNIC)
        else if (typeof aValue === 'string') {
            aValue = aValue.toLowerCase();
            bValue = (bValue || '').toLowerCase();
        }

        // Apply sorting direction
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
    });

    // --- PAGINATION CALCULATIONS ---
    const totalPages = Math.ceil(sortedEmployees.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentEmployees = sortedEmployees.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (pageNumber) => {
        setCurrentPage(pageNumber);
    };

    // --- SUB-COMPONENT: Reusable Sortable Table Header ---
    const SortableHeader = ({ label, columnKey, align = 'left' }) => {
        const isActive = sortConfig.key === columnKey;
        return (
            <th 
                className={`p-5 cursor-pointer hover:bg-emerald-500/10 transition-colors group select-none text-${align}`} 
                onClick={() => handleSort(columnKey)}
            >
                <div className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
                    {label}
                    <div className="flex flex-col opacity-40 group-hover:opacity-100 transition-opacity">
                        {isActive ? (
                            sortConfig.direction === 'asc' 
                                ? <ChevronUpIcon className="w-3.5 h-3.5 text-emerald-900 stroke-[3]" /> 
                                : <ChevronDownIcon className="w-3.5 h-3.5 text-emerald-900 stroke-[3]" />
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

    // --- SINGLE EMPLOYEE PDF GENERATION ---
    const handleDownloadSinglePDF = (emp) => {
        const doc = new jsPDF('portrait', 'mm', 'a4');
        const pageWidth = doc.internal.pageSize.getWidth();

        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.setTextColor(5, 150, 105);
        doc.text("EMPLOYEE PROFILE RECORD", pageWidth / 2, 20, { align: 'center' });

        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated on: ${new Date().toLocaleString()}`, pageWidth / 2, 28, { align: 'center' });
        
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.5);
        doc.line(14, 32, pageWidth - 14, 32);

        const safeDate = (dateStr) => dateStr ? new Date(dateStr).toLocaleDateString() : 'N/A';

        const profileData = [
            ["Employee ID", emp.EmpID, "Full Name", emp.Name],
            ["CNIC", emp.CNIC, "Gender", emp.Gender],
            ["Date of Birth", safeDate(emp.DOB), "Nationality", emp.Nationality || 'N/A'],
            ["Contact No", emp.Contact, "Email", emp.Email || 'N/A'],
            ["Address", emp.Address, "", ""]
        ];

        const employmentData = [
            ["Date of Joining", safeDate(emp.DOJ), "Monthly Salary", `Rs. ${parseFloat(emp.Salary).toLocaleString()}`],
            ["Pay Frequency", emp.PayFrequency || 'Monthly', "Tax/NTN", emp.TaxCode_NTN || 'N/A'],
            ["NI Number", emp.NINumber || 'N/A', "UTR Number", emp.UTRNumber || 'N/A']
        ];

        const bankData = [
            ["Bank Name", emp.BankName || 'N/A', "Account Title", emp.AccountHolderName || 'N/A'],
            ["Account No", emp.AccountNumber || 'N/A', "Sort Code", emp.SortCode || 'N/A'],
            ["IBAN", emp.IBAN || 'N/A', "Swift Code", emp.SwiftCode || 'N/A']
        ];

        const tableStyles = {
            theme: 'grid',
            styles: { fontSize: 10, cellPadding: 4, textColor: [50, 50, 50], lineColor: [220, 220, 220], lineWidth: 0.1 },
            headStyles: { fillColor: [5, 150, 105], textColor: [255, 255, 255], fontStyle: 'bold' },
            columnStyles: { 0: { fontStyle: 'bold', fillColor: [248, 250, 252] }, 2: { fontStyle: 'bold', fillColor: [248, 250, 252] } }
        };

        autoTable(doc, { body: profileData, startY: 40, ...tableStyles });
        
        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.setTextColor(15, 118, 110);
        doc.text("Employment & Financial Details", 14, doc.lastAutoTable.finalY + 12);
        autoTable(doc, { body: employmentData, startY: doc.lastAutoTable.finalY + 16, ...tableStyles });

        doc.text("Bank Account Details", 14, doc.lastAutoTable.finalY + 12);
        autoTable(doc, { body: bankData, startY: doc.lastAutoTable.finalY + 16, ...tableStyles });

        doc.save(`${emp.Name}_Profile_${emp.EmpID}.pdf`);
    };

    return (
        <div className="relative group p-1 md:p-1.5 rounded-[2rem] md:rounded-[3rem] bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-600 shadow-2xl font-['Inter',sans-serif]">
            <div className="bg-white/95 backdrop-blur-xl rounded-[1.8rem] md:rounded-[2.8rem] overflow-hidden border border-white/20">
                
                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-separate border-spacing-y-4 px-8 py-4">
                        <thead className="text-emerald-900 uppercase text-xs font-black tracking-[0.15em]">
                            <tr>
                                <SortableHeader label="Profile" columnKey="Name" />
                                <SortableHeader label="Contact Details" columnKey="Email" />
                                <SortableHeader label="Verification" columnKey="CNIC" />
                                <SortableHeader label="Timeline" columnKey="DOJ" />
                                <SortableHeader label="Salary" columnKey="Salary" />
                                <th className="p-5 text-center cursor-default">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {currentEmployees.map((emp) => (
                                <EmployeeRow 
                                    key={emp.EmpID} 
                                    emp={emp} 
                                    onEdit={onEdit} 
                                    onDelete={onDelete} 
                                    onView={onView}
                                    onDownloadPDF={() => handleDownloadSinglePDF(emp)}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Mobile & Tablet Card View */}
                <div className="lg:hidden p-4 space-y-4">
                    <div className="px-4 py-2 flex justify-between items-center">
                         <h2 className="text-emerald-900 uppercase text-sm font-black tracking-widest">Personnel Records</h2>
                         <div className="text-xs text-emerald-700 font-bold bg-emerald-100 px-2 py-1 rounded-md">
                            Sorting by: {sortConfig.key === 'DOJ' ? 'Timeline' : sortConfig.key}
                         </div>
                    </div>
                    {currentEmployees.map((emp) => (
                        <EmployeeCard 
                            key={emp.EmpID} 
                            emp={emp} 
                            onEdit={onEdit} 
                            onDelete={onDelete}
                            onView={onView}
                            onDownloadPDF={() => handleDownloadSinglePDF(emp)}
                        />
                    ))}
                </div>

                {/* Empty State */}
                {employees.length === 0 && (
                    <div className="p-20 text-center space-y-4">
                        <div className="inline-block p-8 rounded-full bg-emerald-50 text-emerald-300 animate-pulse">
                            <IdentificationIcon className="w-20 h-20"/>
                        </div>
                        <p className="text-slate-800 font-bold tracking-widest uppercase text-sm">Awaiting Personnel Records</p>
                    </div>
                )}

                {/* --- PAGINATION CONTROLS --- */}
                {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between px-8 py-4 border-t border-emerald-50 bg-white/50 gap-4">
                        <span className="text-sm text-slate-500 font-medium">
                            Showing <span className="font-bold text-emerald-700">{indexOfFirstItem + 1}</span> to <span className="font-bold text-emerald-700">{Math.min(indexOfLastItem, sortedEmployees.length)}</span> of <span className="font-bold text-emerald-700">{sortedEmployees.length}</span> entries
                        </span>
                        
                        <div className="flex items-center gap-2">
                            <button 
                                onClick={() => handlePageChange(currentPage - 1)} 
                                disabled={currentPage === 1}
                                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"
                            >
                                <ChevronLeftIcon className="w-5 h-5" />
                            </button>
                            
                            <div className="hidden sm:flex gap-1">
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map(number => (
                                    <button
                                        key={number}
                                        onClick={() => handlePageChange(number)}
                                        className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${currentPage === number ? 'bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-md shadow-emerald-500/30' : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-600'}`}
                                    >
                                        {number}
                                    </button>
                                ))}
                            </div>
                            <span className="sm:hidden text-sm font-bold text-emerald-700 px-2">
                                Page {currentPage} / {totalPages}
                            </span>

                            <button 
                                onClick={() => handlePageChange(currentPage + 1)} 
                                disabled={currentPage === totalPages}
                                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-all"
                            >
                                <ChevronRightIcon className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
            
            <div className="absolute -z-10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-emerald-500/5 blur-[100px] pointer-events-none"></div>
        </div>
    );
};

// --- SUB-COMPONENT: Desktop Row ---
const EmployeeRow = ({ emp, onEdit, onDelete, onView, onDownloadPDF }) => (
    <tr className="group/row bg-white hover:bg-emerald-50/40 shadow-sm border border-slate-100 transition-all duration-300 rounded-2xl">
        <td className="p-5 rounded-l-2xl">
            <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-black text-2xl shadow-md overflow-hidden group-hover/row:scale-110 transition-transform">
                    {emp.EmployeePicture ? (
                        <img src={`data:image/jpeg;base64,${emp.EmployeePicture}`} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                        emp.Name.charAt(0)
                    )}
                </div>
                <div>
                    <span className="block text-xs font-bold text-emerald-600 font-mono tracking-tight mb-0.5">#{emp.EmpID}</span>
                    <span className="block font-extrabold text-black text-lg leading-tight">{emp.Name}</span>
                    <span className="text-xs text-slate-800 font-bold uppercase">{emp.Gender}</span>
                </div>
            </div>
        </td>
        <td className="p-5">
            <div className="space-y-1.5 text-sm font-semibold text-black">
                <div className="flex items-center gap-2"><EnvelopeIcon className="w-4 h-4 text-emerald-500"/> {emp.Email || 'N/A'}</div>
                <div className="flex items-center gap-2"><PhoneIcon className="w-4 h-4 text-emerald-500"/> {emp.Contact}</div>
            </div>
        </td>
        <td className="p-5">
            <div className="text-sm font-bold text-black bg-slate-100 px-3 py-1 rounded-lg inline-block">{emp.CNIC}</div>
            <div className="flex items-center gap-1 text-xs text-black mt-2"><MapPinIcon className="w-4 h-4 text-rose-400"/> {emp.Address}</div>
        </td>
        <td className="p-5 text-sm font-bold text-black">
            <div className="mb-1">DOB: {new Date(emp.DOB).toLocaleDateString()}</div>
            <div className="text-emerald-600">Joined: {new Date(emp.DOJ).toLocaleDateString()}</div>
        </td>
        <td className="p-5">
            <div className="text-xl font-black text-emerald-700"><span className="text-xs mr-1">Rs.</span>{parseFloat(emp.Salary).toLocaleString()}</div>
        </td>
        <td className="p-5 rounded-r-2xl text-center">
            <div className="flex justify-center gap-2">
                <button onClick={() => onView(emp)} title="View Details" className="p-2.5 bg-gray-50 text-gray-600 rounded-xl hover:bg-gray-600 hover:text-white transition-colors"><EyeIcon className="w-5 h-5"/></button>
                <button onClick={onDownloadPDF} title="Download PDF" className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-600 hover:text-white transition-colors"><DocumentArrowDownIcon className="w-5 h-5"/></button>
                <button onClick={() => onEdit(emp)} title="Edit" className="p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-colors"><PencilSquareIcon className="w-5 h-5"/></button>
                <button onClick={() => onDelete(emp.EmpID)} title="Delete" className="p-2.5 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-600 hover:text-white transition-colors"><TrashIcon className="w-5 h-5"/></button>
            </div>
        </td>
    </tr>
);

// --- SUB-COMPONENT: Mobile Card ---
const EmployeeCard = ({ emp, onEdit, onDelete, onView, onDownloadPDF }) => (
    <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-lg space-y-4">
        <div className="flex items-center gap-4 border-b border-slate-50 pb-4">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-black text-2xl shadow-lg overflow-hidden">
                {emp.EmployeePicture ? (
                    <img src={`data:image/jpeg;base64,${emp.EmployeePicture}`} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                    emp.Name.charAt(0)
                )}
            </div>
            <div className="flex-1">
                <span className="block text-xs font-bold text-emerald-600 font-mono">#{emp.EmpID}</span>
                <h3 className="font-extrabold text-slate-800 text-xl">{emp.Name}</h3>
                <p className="text-xs text-slate-400 font-bold uppercase">{emp.Gender}</p>
            </div>
        </div>
        
        <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="space-y-1">
                <p className="text-[10px] uppercase font-black text-slate-400">Salary</p>
                <p className="font-bold text-emerald-700">Rs. {parseFloat(emp.Salary).toLocaleString()}</p>
            </div>
            <div className="space-y-1 text-right">
                <p className="text-[10px] uppercase font-black text-slate-400">CNIC</p>
                <p className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded inline-block font-bold">{emp.CNIC}</p>
            </div>
            <div className="col-span-2 space-y-2 pt-2 border-t border-slate-50">
                <div className="flex items-center gap-2 font-medium text-slate-600"><EnvelopeIcon className="w-4 h-4 text-emerald-500"/> {emp.Email || 'N/A'}</div>
                <div className="flex items-center gap-2 font-medium text-slate-600"><PhoneIcon className="w-4 h-4 text-emerald-500"/> {emp.Contact}</div>
                <div className="flex items-center gap-2 font-medium text-slate-600"><MapPinIcon className="w-4 h-4 text-rose-400"/> {emp.Address}</div>
            </div>
        </div>

        <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-50 mt-2">
            <button onClick={() => onView(emp)} className="flex justify-center p-2.5 bg-gray-50 text-gray-600 rounded-xl hover:bg-gray-600 hover:text-white transition-colors"><EyeIcon className="w-5 h-5"/></button>
            <button onClick={onDownloadPDF} className="flex justify-center p-2.5 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-600 hover:text-white transition-colors"><DocumentArrowDownIcon className="w-5 h-5"/></button>
            <button onClick={() => onEdit(emp)} className="flex justify-center p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-colors"><PencilSquareIcon className="w-5 h-5"/></button>
            <button onClick={() => onDelete(emp.EmpID)} className="flex justify-center p-2.5 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-600 hover:text-white transition-colors"><TrashIcon className="w-5 h-5"/></button>
        </div>
    </div>
);

export default EmployeeList;
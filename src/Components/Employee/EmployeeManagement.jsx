// src/Components/EmployeeManagement.jsx
import React, { useState, useEffect } from 'react';
import { getEmployees, addEmployee, updateEmployee, deleteEmployee } from '../../services/EmployeeService';
import EmployeeForm from './EmployeeForm';
import EmployeeList from './EmployeeList';
import { 
    PlusIcon, 
    DocumentTextIcon, 
    TableCellsIcon, 
    MagnifyingGlassIcon,
    ClockIcon,
    ArrowLeftIcon,
    PencilSquareIcon,
    TrashIcon,
    DocumentArrowDownIcon,
    EnvelopeIcon,
    PhoneIcon,
    MapPinIcon,
    CalendarIcon,
    IdentificationIcon,
    CurrencyDollarIcon,
    UserIcon,
    BriefcaseIcon,
    DocumentDuplicateIcon,
    CheckCircleIcon,
    DocumentTextIcon as DocIcon,
    XMarkIcon,
    BuildingOfficeIcon,
    CreditCardIcon,
    BanknotesIcon
} from '@heroicons/react/24/outline';

import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const EmployeeManagement = () => {
    const [employees, setEmployees] = useState([]);
    const [selectedEmployee, setSelectedEmployee] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [viewEmployee, setViewEmployee] = useState(null);
    const [isCopied, setIsCopied] = useState(false);
    const [selectedImage, setSelectedImage] = useState(null);
    
    // States for Search and Live Clock
    const [searchQuery, setSearchQuery] = useState('');
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        fetchEmployees();
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const fetchEmployees = async () => {
        try {
            const res = await getEmployees();
            setEmployees(res.data);
        } catch (err) {
            console.error("Error fetching employees", err);
        }
    };

    const handleSave = async (formData) => {
        try {
            if (selectedEmployee) {
                await updateEmployee(selectedEmployee.EmpID, formData);
            } else {
                await addEmployee(formData);
            }
            fetchEmployees();
            setShowForm(false);
            setSelectedEmployee(null);
        } catch (err) {
            console.error(err);
            alert("Error saving. Check console.");
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm("Delete this employee?")) {
            await deleteEmployee(id);
            fetchEmployees();
            setViewEmployee(null);
        }
    };

    const handleCopyEmpID = (text) => {
        navigator.clipboard.writeText(text?.toString() || '');
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    // Open document in new tab
    const openDocumentInNewTab = (documentBase64, documentType) => {
        if (!documentBase64) {
            alert(`No ${documentType} document available`);
            return;
        }
        
        let mimeType = 'image/jpeg';
        if (documentBase64.startsWith('JVBERi0')) {
            mimeType = 'application/pdf';
        } else if (documentBase64.startsWith('iVBORw0')) {
            mimeType = 'image/png';
        } else if (documentBase64.startsWith('/9j/')) {
            mimeType = 'image/jpeg';
        }
        
        const newWindow = window.open('');
        if (newWindow) {
            newWindow.document.write(`
                <html>
                    <head><title>${documentType} - Employee Document</title></head>
                    <body style="margin:0; display:flex; justify-content:center; align-items:center; background-color:#1a1a2e; min-height:100vh;">
                        ${mimeType === 'application/pdf' ? 
                            `<iframe src="data:${mimeType};base64,${documentBase64}" style="width:100%; height:100vh; border:none;"></iframe>` :
                            `<img src="data:${mimeType};base64,${documentBase64}" style="max-width:100%; max-height:100vh; object-fit:contain;" alt="${documentType}" />`
                        }
                    </body>
                </html>
            `);
            newWindow.document.close();
        }
    };

    const hasDocument = (docBase64) => {
        return docBase64 && docBase64.length > 0 && docBase64 !== 'null' && docBase64 !== 'undefined';
    };

    // --- FILTER LOGIC ---
    const filteredEmployees = employees.filter(emp => {
        const query = searchQuery.toLowerCase();
        return (
            emp.Name.toLowerCase().includes(query) ||
            emp.EmpID.toString().includes(query) ||
            (emp.CNIC && emp.CNIC.includes(query))
        );
    });

    const formatDate = (dateStr) => {
        if (!dateStr) return 'N/A';
        const d = new Date(dateStr);
        return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount || 0);
    };

    const calculateAge = (dob) => {
        if (!dob) return 'N/A';
        const birthDate = new Date(dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    };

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

    // --- EXPORT TO EXCEL LOGIC ---
    const handleExportExcel = () => {
        if (filteredEmployees.length === 0) {
            alert("No data to export!");
            return;
        }

        const excelData = filteredEmployees.map(emp => ({
            "Emp-ID": emp.EmpID,
            "Name": emp.Name,
            "Email": emp.Email || "",
            "Gender": emp.Gender,
            "CNIC": emp.CNIC,
            "Contact": emp.Contact,
            "DOB": formatDate(emp.DOB),
            "DOJ": formatDate(emp.DOJ),
            "Address": emp.Address,
            "Salary": `Rs ${formatCurrency(emp.Salary)}`
        }));

        const worksheet = XLSX.utils.json_to_sheet(excelData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Employees");
        XLSX.writeFile(workbook, "Employee_Historical_Report.xlsx");
    };

    // --- EXPORT TO PDF LOGIC ---
    const handleExportPDF = () => {
        if (filteredEmployees.length === 0) {
            alert("No data to export!");
            return;
        }

        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.getWidth();

        const totalEmployees = filteredEmployees.length;
        const maleEmployees = filteredEmployees.filter(e => e.Gender === 'Male').length;
        const femaleEmployees = filteredEmployees.filter(e => e.Gender === 'Female').length;
        const otherGender = totalEmployees - maleEmployees - femaleEmployees;
        const totalSalary = filteredEmployees.reduce((sum, e) => sum + parseFloat(e.Salary || 0), 0);
        const avgSalary = totalEmployees ? totalSalary / totalEmployees : 0;

        const now = new Date();
        const dateString = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
        const timeString = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.setTextColor(20, 100, 40);
        doc.text("EMPLOYEE HISTORICAL REPORT", pageWidth / 2, 22, { align: 'center' });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(12);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated on: ${dateString} at ${timeString}`, pageWidth / 2, 32, { align: 'center' });

        doc.setFont("helvetica", "italic");
        doc.setFontSize(11);
        doc.text("Inventory Management System | Developed by Dukes Tech Services", pageWidth / 2, 40, { align: 'center' });

        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.setTextColor(20, 100, 40);
        doc.text("Statistics Summary:", 14, 58);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        
        let startY = 68;
        const lineSpacing = 8;
        doc.text(`• Total Employees: ${totalEmployees}`, 14, startY);
        doc.text(`• Male Employees: ${maleEmployees}`, 14, startY + lineSpacing);
        doc.text(`• Female Employees: ${femaleEmployees}`, 14, startY + lineSpacing * 2);
        doc.text(`• Other Gender: ${otherGender}`, 14, startY + lineSpacing * 3);
        doc.text(`• Total Monthly Salary: Rs ${formatCurrency(totalSalary)}`, 14, startY + lineSpacing * 4);
        doc.text(`• Average Salary: Rs ${formatCurrency(avgSalary)}`, 14, startY + lineSpacing * 5);

        const tableColumn = ["Emp-ID", "Name", "Email", "Gender", "CNIC", "Contact", "DOB", "DOJ", "Address", "Salary"];
        const tableRows = [];

        filteredEmployees.forEach(emp => {
            const empData = [
                emp.EmpID, emp.Name, emp.Email || "", emp.Gender, emp.CNIC, emp.Contact,
                formatDate(emp.DOB), formatDate(emp.DOJ), emp.Address,
                `Rs ${formatCurrency(emp.Salary)}`
            ];
            tableRows.push(empData);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 125,
            theme: 'grid',
            headStyles: { fillColor: [15, 110, 45], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'left', lineColor: [0, 0, 0], lineWidth: 0.5 },
            alternateRowStyles: { fillColor: [235, 245, 235] },
            styles: { fontSize: 9, cellPadding: 4, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.5 },
            columnStyles: { 9: { halign: 'right' } }
        });

        doc.save("Employee_Historical_Report.pdf");
    };

    // ==========================================
    // FULL-SCREEN EMPLOYEE DETAIL VIEW
    // ==========================================
    if (viewEmployee) {
        const emp = viewEmployee;
        const DetailRow = ({ label, value, icon: Icon }) => (
            <div className="flex items-start gap-3 py-2">
                {Icon && <Icon className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />}
                <div className="flex-1">
                    <p className="text-slate-400 text-xs font-medium">{label}</p>
                    <p className="font-medium text-slate-700">{value || 'N/A'}</p>
                </div>
            </div>
        );

        const DocumentCard = ({ label, base64Data }) => (
            <div className="space-y-2">
                <span className="text-sm font-bold text-slate-500 block">{label}</span>
                {hasDocument(base64Data) ? (
                    <div className="flex gap-2">
                        <div 
                            className="flex-1 border border-emerald-100 rounded-xl overflow-hidden bg-slate-50 h-32 relative group cursor-pointer shadow-sm" 
                            onClick={(e) => {
                                e.stopPropagation();
                                setSelectedImage(base64Data);
                            }}
                        >
                            <img src={`data:image/jpeg;base64,${base64Data}`} alt={label} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                            <div className="absolute inset-0 bg-emerald-900/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <span className="bg-white text-emerald-800 text-xs font-bold px-3 py-1 rounded-full shadow-lg">Preview</span>
                            </div>
                        </div>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                openDocumentInNewTab(base64Data, label);
                            }}
                            className="px-3 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-colors flex flex-col items-center justify-center gap-1 border border-blue-200"
                            title={`Open ${label} in new tab`}
                        >
                            <DocIcon className="w-5 h-5" />
                            <span className="text-[10px] font-bold">Open</span>
                        </button>
                    </div>
                ) : (
                    <div className="border-2 border-dashed border-slate-200 rounded-xl h-32 flex items-center justify-center bg-slate-50 text-slate-400 font-bold text-xs uppercase tracking-widest">
                        Not Uploaded
                    </div>
                )}
            </div>
        );

        return (
            <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-100 via-slate-50 to-teal-100 font-['Inter',sans-serif]">
                {/* Animated Background Blobs */}
                <div className="fixed top-0 left-0 w-96 h-96 bg-emerald-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
                <div className="fixed top-0 right-0 w-96 h-96 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
                <div className="fixed -bottom-8 left-20 w-72 h-72 bg-emerald-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

                {/* Header with Back Button */}
                <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-emerald-100 shadow-sm">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                            <button
                                onClick={() => setViewEmployee(null)}
                                className="flex items-center gap-2 px-4 py-2.5 bg-white border border-emerald-200 text-emerald-700 rounded-xl font-bold hover:bg-emerald-50 hover:shadow-md transition-all group w-full sm:w-auto justify-center"
                            >
                                <ArrowLeftIcon className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                                Back to Dashboard
                            </button>
                            
                            <div className="flex items-center gap-3 flex-wrap justify-center">
                                <button
                                    onClick={() => handleDownloadSinglePDF(emp)}
                                    className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 text-emerald-700 rounded-xl font-bold border border-emerald-200 hover:bg-emerald-600 hover:text-white transition-all"
                                    title="Download PDF"
                                >
                                    <DocumentArrowDownIcon className="w-5 h-5" />
                                    <span className="hidden sm:inline">Download PDF</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setViewEmployee(null);
                                        setSelectedEmployee(emp);
                                        setShowForm(true);
                                    }}
                                    className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 text-blue-700 rounded-xl font-bold border border-blue-200 hover:bg-blue-600 hover:text-white transition-all"
                                >
                                    <PencilSquareIcon className="w-5 h-5" />
                                    <span className="hidden sm:inline">Edit</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setViewEmployee(null);
                                        handleDelete(emp.EmpID);
                                    }}
                                    className="flex items-center gap-2 px-4 py-2.5 bg-rose-50 text-rose-700 rounded-xl font-bold border border-rose-200 hover:bg-rose-600 hover:text-white transition-all"
                                >
                                    <TrashIcon className="w-5 h-5" />
                                    <span className="hidden sm:inline">Delete</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Content */}
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
                    {/* Profile Header Card */}
                    <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 sm:p-8 border border-white shadow-xl mb-6">
                        <div className="flex flex-col md:flex-row items-center gap-6">
                            {/* Avatar */}
                            <div className="h-28 w-28 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 overflow-hidden shrink-0 flex items-center justify-center text-white text-5xl font-black shadow-lg">
                                {emp.EmployeePicture ? (
                                    <img src={`data:image/jpeg;base64,${emp.EmployeePicture}`} alt="Profile" className="w-full h-full object-cover" />
                                ) : (
                                    emp.Name.charAt(0)
                                )}
                            </div>
                            
                            {/* Employee Info */}
                            <div className="text-center md:text-left flex-1">
                                <div className="flex items-center gap-2 justify-center md:justify-start mb-1">
                                    <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-2 py-1 rounded uppercase">ID: {emp.EmpID}</span>
                                    <button 
                                        onClick={() => handleCopyEmpID(emp.EmpID)}
                                        className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                                        title="Copy Employee ID"
                                    >
                                        {isCopied ? <CheckCircleIcon className="w-4 h-4 text-emerald-500" /> : <DocumentDuplicateIcon className="w-4 h-4" />}
                                    </button>
                                </div>
                                <h1 className="text-3xl sm:text-4xl font-black text-slate-800">{emp.Name}</h1>
                                <p className="text-slate-500 font-bold mt-1">{emp.Email || 'No Email Provided'}</p>
                                <span className="inline-block mt-2 px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-bold uppercase">
                                    {emp.Gender}
                                </span>
                            </div>
                            
                            {/* Salary Display */}
                            <div className="text-center md:text-right">
                                <p className="text-xs uppercase font-black text-slate-400">Monthly Salary</p>
                                <p className="text-3xl font-black text-emerald-600">Rs. {formatCurrency(emp.Salary)}</p>
                            </div>
                        </div>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Left Column - Personal Info */}
                        <div className="lg:col-span-1 space-y-6">
                            <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 border border-white shadow-xl">
                                <h2 className="font-black text-slate-800 text-lg mb-4 border-b-2 border-emerald-200 pb-2 inline-block uppercase">
                                    Personal Information
                                </h2>
                                <div className="space-y-1">
                                    <DetailRow label="CNIC" value={emp.CNIC} icon={IdentificationIcon} />
                                    <DetailRow label="Date of Birth" value={`${formatDate(emp.DOB)} (${calculateAge(emp.DOB)} years)`} icon={CalendarIcon} />
                                    <DetailRow label="Nationality" value={emp.Nationality} icon={UserIcon} />
                                    <DetailRow label="Contact" value={emp.Contact} icon={PhoneIcon} />
                                    <DetailRow label="Address" value={emp.Address} icon={MapPinIcon} />
                                </div>
                            </div>
                        </div>

                        {/* Middle Column - Employment & Bank Details */}
                        <div className="lg:col-span-1 space-y-6">
                            <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 border border-white shadow-xl">
                                <h2 className="font-black text-slate-800 text-lg mb-4 border-b-2 border-emerald-200 pb-2 inline-block uppercase">
                                    Employment Details
                                </h2>
                                <div className="space-y-1">
                                    <DetailRow label="Join Date" value={formatDate(emp.DOJ)} icon={BriefcaseIcon} />
                                    <DetailRow label="Pay Frequency" value={emp.PayFrequency || 'Monthly'} icon={CurrencyDollarIcon} />
                                    <DetailRow label="Tax Code / NTN" value={emp.TaxCode_NTN} icon={DocIcon} />
                                    <DetailRow label="NI Number" value={emp.NINumber} icon={IdentificationIcon} />
                                    <DetailRow label="UTR Number" value={emp.UTRNumber} icon={DocIcon} />
                                </div>
                            </div>

                            <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 border border-white shadow-xl">
                                <h2 className="font-black text-slate-800 text-lg mb-4 border-b-2 border-emerald-200 pb-2 inline-block uppercase">
                                    Bank Details
                                </h2>
                                <div className="space-y-1">
                                    <DetailRow label="Bank Name" value={emp.BankName} icon={BuildingOfficeIcon} />
                                    <DetailRow label="Account Title" value={emp.AccountHolderName} icon={UserIcon} />
                                    <DetailRow label="Account Number" value={emp.AccountNumber} icon={CreditCardIcon} />
                                    <DetailRow label="Sort Code" value={emp.SortCode} icon={DocIcon} />
                                    <DetailRow label="IBAN" value={emp.IBAN} icon={BanknotesIcon} />
                                    <DetailRow label="Swift Code" value={emp.SwiftCode} icon={DocIcon} />
                                </div>
                            </div>
                        </div>

                        {/* Right Column - KYE Documents */}
                        <div className="lg:col-span-1">
                            <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 border border-white shadow-xl">
                                <h2 className="font-black text-slate-800 text-lg mb-4 border-b-2 border-emerald-200 pb-2 inline-block uppercase">
                                    KYE Documents
                                </h2>
                                <div className="grid grid-cols-1 gap-4">
                                    <DocumentCard label="ID Card / CNIC" base64Data={emp.IdCard || emp.CNICDoc} />
                                    <DocumentCard label="Utility Bill" base64Data={emp.UtilityBill} />
                                    <DocumentCard label="Passport" base64Data={emp.PassportPicture} />
                                    <DocumentCard label="Driving Licence" base64Data={emp.DrivingLicencePicture} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Full Screen Image Lightbox */}
                {selectedImage && (
                    <div 
                        className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/90 backdrop-blur-md p-4 sm:p-8 cursor-zoom-out"
                        onClick={() => setSelectedImage(null)}
                    >
                        <div className="relative flex justify-center items-center w-full h-full max-w-5xl" onClick={e => e.stopPropagation()}>
                            <button 
                                className="absolute -top-4 -right-4 sm:-top-8 sm:-right-8 p-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors z-10"
                                onClick={() => setSelectedImage(null)}
                                title="Close"
                            >
                                <XMarkIcon className="w-8 h-8" />
                            </button>
                            <img 
                                src={`data:image/jpeg;base64,${selectedImage}`} 
                                alt="Document Preview" 
                                className="max-w-full max-h-full object-contain rounded-xl shadow-2xl border border-white/10"
                            />
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // If showing form, show form view
    if (showForm) {
        return (
            <EmployeeForm 
                selectedEmployee={selectedEmployee} 
                onSave={handleSave} 
                onCancel={() => {
                    setShowForm(false);
                    setSelectedEmployee(null);
                }} 
            />
        );
    }

    // Main List View (Dashboard)
    return (
        <div className="h-full font-['Inter',sans-serif]">
            <div className="min-h-full py-10 px-4 sm:px-6 lg:px-8 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-100 via-slate-50 to-teal-100 relative overflow-hidden">
                
                {/* Animated Background Blobs */}
                <div className="absolute top-0 left-0 w-96 h-96 bg-emerald-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
                <div className="absolute top-0 right-0 w-96 h-96 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>
                <div className="absolute -bottom-8 left-20 w-72 h-72 bg-emerald-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000 pointer-events-none"></div>

                {/* Live Clock Display (Pinned top right) */}
                <div className="absolute top-0 right-0 hidden sm:flex items-center gap-2 text-emerald-700 font-bold text-sm bg-white/60 backdrop-blur-md px-5 py-2.5 rounded-bl-3xl border-b border-l border-white/50 shadow-sm z-20">
                    <ClockIcon className="w-4 h-4" />
                    {currentTime.toLocaleString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>

                <div className="max-w-7xl mx-auto relative z-10 space-y-8 animate-fade-in-up">
                    
                    {/* HEADER */}
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mt-6 sm:mt-0">
                        <div>
                            <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight drop-shadow-sm">
                                Employee <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 to-teal-500">Details</span>
                            </h1>
                            <p className="text-black text-sm sm:text-base font-bold mt-2 bg-white/40 inline-block px-3 py-1 rounded-lg backdrop-blur-sm border border-white/40">
                                Manage, view, and export employee records beautifully.
                            </p>
                        </div>

                        {/* Mobile Clock Fallback */}
                        <div className="sm:hidden flex items-center gap-2 text-emerald-700 font-bold text-xs bg-white/60 backdrop-blur-md px-4 py-2 rounded-xl border border-white/50 shadow-sm w-full justify-center">
                            <ClockIcon className="w-4 h-4" />
                            {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </div>
                    </div>

                    {/* TOOLBAR */}
                    <div className="flex flex-col xl:flex-row gap-4 justify-between items-center bg-white/80 backdrop-blur-xl p-3 pl-5 rounded-[2rem] shadow-xl shadow-emerald-900/5 border border-white">
                        
                        {/* Search Bar */}
                        <div className="relative w-full xl:w-96 flex-1">
                            <MagnifyingGlassIcon className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400" />
                            <input 
                                type="text" 
                                placeholder="Search by ID, Name, or CNIC..." 
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-11 pr-4 py-3.5 bg-white/50 border border-emerald-100 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-400 text-slate-800 placeholder-slate-400 font-bold transition-all shadow-sm"
                            />
                        </div>

                        {/* Action Buttons Group */}
                        <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                            <div className="flex gap-2 w-full sm:w-auto">
                                <button 
                                    onClick={handleExportPDF}
                                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-rose-600 hover:text-white hover:border-rose-500 hover:bg-rose-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-rose-500/20"
                                    title="Export as PDF"
                                >
                                    <DocumentTextIcon className="w-5 h-5" />
                                    <span className="sm:hidden">PDF</span>
                                </button>
                                
                                <button 
                                    onClick={handleExportExcel}
                                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-slate-200 text-emerald-600 hover:text-white hover:border-emerald-500 hover:bg-emerald-500 px-5 py-3.5 rounded-2xl font-bold transition-all shadow-sm hover:shadow-emerald-500/20"
                                    title="Export as Excel"
                                >
                                    <TableCellsIcon className="w-5 h-5" />
                                    <span className="sm:hidden">Excel</span>
                                </button>
                            </div>

                            <button 
                                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white px-8 py-3.5 rounded-2xl font-black shadow-lg shadow-emerald-500/30 transform hover:-translate-y-1 transition-all duration-300"
                                onClick={() => { setSelectedEmployee(null); setShowForm(true); }}
                            >
                                <PlusIcon className="w-5 h-5" strokeWidth={2.5} />
                                Add New Employee
                            </button>
                        </div>
                    </div>

                    {/* LIST COMPONENT */}
                    <EmployeeList 
                        employees={filteredEmployees} 
                        onEdit={(emp) => { setSelectedEmployee(emp); setShowForm(true); }} 
                        onDelete={handleDelete}
                        onView={(emp) => setViewEmployee(emp)}
                    />
                </div>
            </div>
        </div>
    );
};

export default EmployeeManagement;
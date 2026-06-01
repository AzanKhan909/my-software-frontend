// src/Components/EmployeeDetailView.jsx
import React, { useState } from 'react';
import { 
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
    DocumentTextIcon,
    XMarkIcon,
    BuildingOfficeIcon,
    CreditCardIcon,
    BanknotesIcon
} from '@heroicons/react/24/outline';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const EmployeeDetailView = ({ employee, onBack, onEdit, onDelete }) => {
    const [isCopied, setIsCopied] = useState(false);
    const [selectedImage, setSelectedImage] = useState(null);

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

    const handleCopyEmpID = (text) => {
        navigator.clipboard.writeText(text?.toString() || '');
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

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
                        <img src="data:${mimeType};base64,${documentBase64}" style="max-width:100%; max-height:100vh; object-fit:contain;" alt="${documentType}" />
                    </body>
                </html>
            `);
            newWindow.document.close();
        }
    };

    const hasDocument = (docBase64) => {
        return docBase64 && docBase64.length > 0 && docBase64 !== 'null' && docBase64 !== 'undefined';
    };

    const handleDownloadPDF = () => {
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
            ["Employee ID", employee.EmpID, "Full Name", employee.Name],
            ["CNIC", employee.CNIC, "Gender", employee.Gender],
            ["Date of Birth", safeDate(employee.DOB), "Nationality", employee.Nationality || 'N/A'],
            ["Contact No", employee.Contact, "Email", employee.Email || 'N/A'],
            ["Address", employee.Address, "", ""]
        ];

        const employmentData = [
            ["Date of Joining", safeDate(employee.DOJ), "Monthly Salary", `Rs. ${parseFloat(employee.Salary).toLocaleString()}`],
            ["Pay Frequency", employee.PayFrequency || 'Monthly', "Tax/NTN", employee.TaxCode_NTN || 'N/A'],
            ["NI Number", employee.NINumber || 'N/A', "UTR Number", employee.UTRNumber || 'N/A']
        ];

        const bankData = [
            ["Bank Name", employee.BankName || 'N/A', "Account Title", employee.AccountHolderName || 'N/A'],
            ["Account No", employee.AccountNumber || 'N/A', "Sort Code", employee.SortCode || 'N/A'],
            ["IBAN", employee.IBAN || 'N/A', "Swift Code", employee.SwiftCode || 'N/A']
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

        doc.save(`${employee.Name}_Profile_${employee.EmpID}.pdf`);
    };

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
                        onClick={() => setSelectedImage(base64Data)}
                    >
                        <img src={`data:image/jpeg;base64,${base64Data}`} alt={label} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                        <div className="absolute inset-0 bg-emerald-900/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="bg-white text-emerald-800 text-xs font-bold px-3 py-1 rounded-full shadow-lg">Preview</span>
                        </div>
                    </div>
                    <button
                        onClick={() => openDocumentInNewTab(base64Data, label)}
                        className="px-3 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-colors flex flex-col items-center justify-center gap-1 border border-blue-200"
                        title={`Open ${label} in new tab`}
                    >
                        <DocumentTextIcon className="w-5 h-5" />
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
                    <div className="flex items-center justify-between">
                        <button
                            onClick={onBack}
                            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-emerald-200 text-emerald-700 rounded-xl font-bold hover:bg-emerald-50 hover:shadow-md transition-all group"
                        >
                            <ArrowLeftIcon className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                            Back to Dashboard
                        </button>
                        
                        <div className="flex items-center gap-3">
                            <button
                                onClick={handleDownloadPDF}
                                className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 text-emerald-700 rounded-xl font-bold border border-emerald-200 hover:bg-emerald-600 hover:text-white transition-all"
                                title="Download PDF"
                            >
                                <DocumentArrowDownIcon className="w-5 h-5" />
                                <span className="hidden sm:inline">Download PDF</span>
                            </button>
                            <button
                                onClick={() => onEdit(employee)}
                                className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 text-blue-700 rounded-xl font-bold border border-blue-200 hover:bg-blue-600 hover:text-white transition-all"
                            >
                                <PencilSquareIcon className="w-5 h-5" />
                                <span className="hidden sm:inline">Edit</span>
                            </button>
                            <button
                                onClick={() => {
                                    if (window.confirm("Delete this employee?")) {
                                        onDelete(employee.EmpID);
                                    }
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
                            {employee.EmployeePicture ? (
                                <img src={`data:image/jpeg;base64,${employee.EmployeePicture}`} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                employee.Name.charAt(0)
                            )}
                        </div>
                        
                        {/* Employee Info */}
                        <div className="text-center md:text-left flex-1">
                            <div className="flex items-center gap-2 justify-center md:justify-start mb-1">
                                <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-2 py-1 rounded uppercase">ID: {employee.EmpID}</span>
                                <button 
                                    onClick={() => handleCopyEmpID(employee.EmpID)}
                                    className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                                    title="Copy Employee ID"
                                >
                                    {isCopied ? <CheckCircleIcon className="w-4 h-4 text-emerald-500" /> : <DocumentDuplicateIcon className="w-4 h-4" />}
                                </button>
                            </div>
                            <h1 className="text-3xl sm:text-4xl font-black text-slate-800">{employee.Name}</h1>
                            <p className="text-slate-500 font-bold mt-1">{employee.Email || 'No Email Provided'}</p>
                            <span className="inline-block mt-2 px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-bold uppercase">
                                {employee.Gender}
                            </span>
                        </div>
                        
                        {/* Salary Display */}
                        <div className="text-center md:text-right">
                            <p className="text-xs uppercase font-black text-slate-400">Monthly Salary</p>
                            <p className="text-3xl font-black text-emerald-600">Rs. {formatCurrency(employee.Salary)}</p>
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
                                <DetailRow label="CNIC" value={employee.CNIC} icon={IdentificationIcon} />
                                <DetailRow label="Date of Birth" value={`${formatDate(employee.DOB)} (${calculateAge(employee.DOB)} years)`} icon={CalendarIcon} />
                                <DetailRow label="Nationality" value={employee.Nationality} icon={UserIcon} />
                                <DetailRow label="Contact" value={employee.Contact} icon={PhoneIcon} />
                                <DetailRow label="Address" value={employee.Address} icon={MapPinIcon} />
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
                                <DetailRow label="Join Date" value={formatDate(employee.DOJ)} icon={BriefcaseIcon} />
                                <DetailRow label="Pay Frequency" value={employee.PayFrequency || 'Monthly'} icon={CurrencyDollarIcon} />
                                <DetailRow label="Tax Code / NTN" value={employee.TaxCode_NTN} icon={DocumentTextIcon} />
                                <DetailRow label="NI Number" value={employee.NINumber} icon={IdentificationIcon} />
                                <DetailRow label="UTR Number" value={employee.UTRNumber} icon={DocumentTextIcon} />
                            </div>
                        </div>

                        <div className="bg-white/80 backdrop-blur-xl rounded-[2rem] p-6 border border-white shadow-xl">
                            <h2 className="font-black text-slate-800 text-lg mb-4 border-b-2 border-emerald-200 pb-2 inline-block uppercase">
                                Bank Details
                            </h2>
                            <div className="space-y-1">
                                <DetailRow label="Bank Name" value={employee.BankName} icon={BuildingOfficeIcon} />
                                <DetailRow label="Account Title" value={employee.AccountHolderName} icon={UserIcon} />
                                <DetailRow label="Account Number" value={employee.AccountNumber} icon={CreditCardIcon} />
                                <DetailRow label="Sort Code" value={employee.SortCode} icon={DocumentTextIcon} />
                                <DetailRow label="IBAN" value={employee.IBAN} icon={BanknotesIcon} />
                                <DetailRow label="Swift Code" value={employee.SwiftCode} icon={DocumentTextIcon} />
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
                                <DocumentCard label="ID Card / CNIC" base64Data={employee.IdCard || employee.CNICDoc} />
                                <DocumentCard label="Utility Bill" base64Data={employee.UtilityBill} />
                                <DocumentCard label="Passport" base64Data={employee.PassportPicture} />
                                <DocumentCard label="Driving Licence" base64Data={employee.DrivingLicencePicture} />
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
};

export default EmployeeDetailView;
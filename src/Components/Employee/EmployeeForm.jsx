// EmployeeForm.jsx
import React, { useState, useEffect } from 'react';

const EmployeeForm = ({ selectedEmployee, onSave, onCancel }) => {
    const [employee, setEmployee] = useState({
        Name: '', Email: '', Gender: 'Male', CNIC: '', 
        Contact: '', DOB: '', DOJ: '', Address: '', Salary: '',
        TaxCode_NTN: '', Nationality: '', NINumber: '', UTRNumber: '',
        BankName: '', AccountHolderName: '', AccountNumber: '', 
        SortCode: '', IBAN: '', SwiftCode: '', PayFrequency: 'Monthly'
    });
    
    // File States - Added file type tracking
    const [idCardFile, setIdCardFile] = useState(null);
    const [idCardFileType, setIdCardFileType] = useState(null);
    const [utilityBillFile, setUtilityBillFile] = useState(null);
    const [utilityBillFileType, setUtilityBillFileType] = useState(null);
    const [employeePictureFile, setEmployeePictureFile] = useState(null);
    const [employeePictureFileType, setEmployeePictureFileType] = useState(null);
    const [passportFile, setPassportFile] = useState(null);
    const [passportFileType, setPassportFileType] = useState(null);
    const [drivingLicenceFile, setDrivingLicenceFile] = useState(null);
    const [drivingLicenceFileType, setDrivingLicenceFileType] = useState(null);

    // Track which saved images the user wants to delete
    const [removeFlags, setRemoveFlags] = useState({
        IdCard: false,
        UtilityBill: false,
        EmployeePicture: false,
        PassportPicture: false,
        DrivingLicencePicture: false
    });
    
    // UI State
    const [previewImage, setPreviewImage] = useState(null);
    const [previewType, setPreviewType] = useState(null);
    const [toast, setToast] = useState({ show: false, message: '' });

    useEffect(() => {
        if (selectedEmployee) {
            const formattedEmployee = { ...selectedEmployee };
            if (formattedEmployee.DOB) formattedEmployee.DOB = formattedEmployee.DOB.split('T')[0];
            if (formattedEmployee.DOJ) formattedEmployee.DOJ = formattedEmployee.DOJ.split('T')[0];
            
            Object.keys(formattedEmployee).forEach(key => {
                if (formattedEmployee[key] === null) formattedEmployee[key] = '';
            });
            setEmployee(formattedEmployee);
            
            // Reset remove flags when a new employee is selected
            setRemoveFlags({
                IdCard: false, UtilityBill: false, EmployeePicture: false, 
                PassportPicture: false, DrivingLicencePicture: false
            });
        }
    }, [selectedEmployee]);

    const handleChange = (e) => {
        let { name, value } = e.target;
        if (name === 'CNIC') value = value.replace(/\D/g, '').slice(0, 13);
        if (name === 'Contact') value = value.replace(/\D/g, '').slice(0, 11);
        setEmployee({ ...employee, [name]: value });
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Check file type
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
        if (!allowedTypes.includes(file.type)) {
            alert('Invalid file type. Please upload JPEG, PNG, or PDF files only.');
            e.target.value = '';
            return;
        }

        const maxKb = 200;
        if (file.size > maxKb * 1024) {
            alert(`File size exceeds ${maxKb}KB limit. This file is ${(file.size / 1024).toFixed(1)}KB.`);
            e.target.value = '';
            return;
        }

        if (e.target.name === 'IdCardFile') {
            setIdCardFile(file);
            setIdCardFileType(file.type);
        }
        if (e.target.name === 'UtilityBillFile') {
            setUtilityBillFile(file);
            setUtilityBillFileType(file.type);
        }
        if (e.target.name === 'EmployeePictureFile') {
            setEmployeePictureFile(file);
            setEmployeePictureFileType(file.type);
        }
        if (e.target.name === 'PassportPictureFile') {
            setPassportFile(file);
            setPassportFileType(file.type);
        }
        if (e.target.name === 'DrivingLicencePictureFile') {
            setDrivingLicenceFile(file);
            setDrivingLicenceFileType(file.type);
        }
    };

    // Generic remove function that clears both the new file and marks the saved file for deletion
    const handleRemoveImage = (type) => {
        if (type === 'IdCard') { 
            setIdCardFile(null); 
            setIdCardFileType(null);
            document.getElementById('IdCardFile').value = ''; 
        }
        if (type === 'UtilityBill') { 
            setUtilityBillFile(null); 
            setUtilityBillFileType(null);
            document.getElementById('UtilityBillFile').value = ''; 
        }
        if (type === 'EmployeePicture') { 
            setEmployeePictureFile(null); 
            setEmployeePictureFileType(null);
            document.getElementById('EmployeePictureFile').value = ''; 
        }
        if (type === 'PassportPicture') { 
            setPassportFile(null); 
            setPassportFileType(null);
            document.getElementById('PassportPictureFile').value = ''; 
        }
        if (type === 'DrivingLicencePicture') { 
            setDrivingLicenceFile(null); 
            setDrivingLicenceFileType(null);
            document.getElementById('DrivingLicencePictureFile').value = ''; 
        }
        
        setRemoveFlags(prev => ({ ...prev, [type]: true }));
    };

    // Modified to handle PDF and images in new tab
    const handleView = (file, base64, fileType = null) => {
        if (file) {
            // New file upload
            const blobUrl = URL.createObjectURL(file);
            if (file.type === 'application/pdf') {
                window.open(blobUrl, '_blank');
            } else {
                setPreviewImage(blobUrl);
                setPreviewType('image');
            }
        } else if (base64) {
            // Existing file from database - determine type from base64 header or extension
            const isPdf = base64.startsWith('JVBERi0'); // PDF files start with this base64 signature
            const base64Data = `data:${isPdf ? 'application/pdf' : 'image/jpeg'};base64,${base64}`;
            
            if (isPdf) {
                // Open PDF in new tab
                const pdfWindow = window.open();
                pdfWindow.document.write(`<iframe width='100%' height='100%' src='${base64Data}'></iframe>`);
            } else {
                setPreviewImage(base64Data);
                setPreviewType('image');
            }
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        const dobDate = new Date(employee.DOB);
        const dojDate = new Date(employee.DOJ);
        if (dobDate > dojDate) return alert("Date of Birth cannot be greater than Date of Joining.");

        let ageAtJoining = dojDate.getFullYear() - dobDate.getFullYear();
        const monthDiff = dojDate.getMonth() - dobDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && dojDate.getDate() < dobDate.getDate())) ageAtJoining--;
        if (ageAtJoining < 16) return alert("Employee must be at least 16 years old at the time of joining.");

        const formData = new FormData();
        
        formData.append('Name', employee.Name);
        formData.append('Email', employee.Email || '');
        formData.append('Gender', employee.Gender);
        formData.append('CNIC', employee.CNIC);
        formData.append('Contact', employee.Contact);
        formData.append('Address', employee.Address);
        formData.append('Salary', parseFloat(employee.Salary) || 0);
        
        if (employee.DOB) formData.append('DOB', employee.DOB);
        if (employee.DOJ) formData.append('DOJ', employee.DOJ);

        formData.append('TaxCode_NTN', employee.TaxCode_NTN || '');
        formData.append('Nationality', employee.Nationality || '');
        formData.append('NINumber', employee.NINumber || '');
        formData.append('UTRNumber', employee.UTRNumber || '');
        formData.append('BankName', employee.BankName || '');
        formData.append('AccountHolderName', employee.AccountHolderName || '');
        formData.append('AccountNumber', employee.AccountNumber || '');
        formData.append('SortCode', employee.SortCode || '');
        formData.append('IBAN', employee.IBAN || '');
        formData.append('SwiftCode', employee.SwiftCode || '');
        formData.append('PayFrequency', employee.PayFrequency || 'Monthly');

        // Append File Deletion Flags
        formData.append('RemoveIdCard', removeFlags.IdCard);
        formData.append('RemoveUtilityBill', removeFlags.UtilityBill);
        formData.append('RemoveEmployeePicture', removeFlags.EmployeePicture);
        formData.append('RemovePassportPicture', removeFlags.PassportPicture);
        formData.append('RemoveDrivingLicencePicture', removeFlags.DrivingLicencePicture);

        // Append Files
        if (idCardFile) formData.append('IdCardFile', idCardFile);
        if (utilityBillFile) formData.append('UtilityBillFile', utilityBillFile);
        if (employeePictureFile) formData.append('EmployeePictureFile', employeePictureFile);
        if (passportFile) formData.append('PassportPictureFile', passportFile);
        if (drivingLicenceFile) formData.append('DrivingLicencePictureFile', drivingLicenceFile);

        setToast({ show: true, message: employee.EmpID ? 'Employee updated successfully!' : 'Employee registered successfully!' });

        setTimeout(() => {
            setToast({ show: false, message: '' });
            onSave(formData);
        }, 1500);
    };

    const inputClasses = "w-full px-4 py-3 mt-1 bg-white/50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all duration-300 hover:shadow-sm";
    const labelClasses = "block text-sm font-bold text-gray-700 ml-1";
    const sectionTitleClasses = "text-xl font-extrabold text-gray-900 flex items-center mb-6 border-b border-gray-200 pb-3";

    // Helper variables to determine visibility of images based on whether they were deleted
    const hasSavedPic = employee.EmployeePicture && !removeFlags.EmployeePicture;
    const hasSavedId = employee.IdCard && !removeFlags.IdCard;
    const hasSavedUtility = employee.UtilityBill && !removeFlags.UtilityBill;
    const hasSavedPassport = employee.PassportPicture && !removeFlags.PassportPicture;
    const hasSavedLicence = employee.DrivingLicencePicture && !removeFlags.DrivingLicencePicture;

    return (
        <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 flex flex-col items-center bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-100 via-gray-50 to-emerald-200 relative overflow-hidden">
            
            <div className="absolute top-0 left-0 w-96 h-96 bg-emerald-300 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-96 h-96 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000 pointer-events-none"></div>

            {toast.show && (
                <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3">
                    <svg className="w-6 h-6 text-emerald-100" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    <span className="font-semibold">{toast.message}</span>
                </div>
            )}

            {previewImage && previewType === 'image' && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 transition-opacity duration-300" onClick={() => setPreviewImage(null)}>
                    <div className="relative max-w-4xl w-full bg-white p-2 rounded-2xl shadow-2xl transform transition-all scale-100" onClick={e => e.stopPropagation()}>
                        <button className="absolute -top-4 -right-4 bg-red-500 text-white rounded-full w-10 h-10 flex items-center justify-center hover:bg-red-600 shadow-lg border-2 border-white transition-colors" onClick={() => setPreviewImage(null)}>✕</button>
                        <img src={previewImage} alt="Preview" className="w-full h-auto max-h-[85vh] object-contain rounded-xl" />
                    </div>
                </div>
            )}

            <div className="w-full max-w-5xl relative z-10">
                <button onClick={onCancel} className="group mb-6 flex items-center gap-2 text-black hover:text-emerald-700 font-semibold transition-colors duration-300">
                    <div className="bg-white/60 p-2 rounded-lg group-hover:bg-emerald-100 transition-colors shadow-sm">
                        <svg className="w-5 h-5 transform group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                    </div>
                    Back to Directory
                </button>

                <form onSubmit={handleSubmit} className="w-full bg-white/80 backdrop-blur-xl p-8 sm:p-10 rounded-[2.5rem] shadow-2xl border border-white">
                    <div className="mb-10 text-center">
                        <span className="inline-block py-1 px-3 rounded-full bg-emerald-100 text-emerald-800 text-sm font-bold tracking-wider mb-3">
                            {employee.EmpID ? 'UPDATE RECORD' : 'NEW REGISTRATION'}
                        </span>
                        <h3 className="text-4xl font-extrabold text-gray-900 tracking-tight">
                            {employee.EmpID ? 'Edit Employee Profile' : 'Add New Employee'}
                        </h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
                        {/* Profile Picture Upload */}
                        <div className="col-span-1 flex flex-col items-center justify-center bg-white/60 p-6 rounded-3xl border border-emerald-100 shadow-sm relative">
                            <label className={`${labelClasses} text-center mb-4`}>Profile Picture (Optional)</label>
                            
                            <label className="relative w-32 h-32 rounded-full border-4 border-dashed border-emerald-200 hover:border-emerald-400 flex items-center justify-center cursor-pointer overflow-hidden group bg-gray-50 transition-colors">
                                {(employeePictureFile || hasSavedPic) ? (
                                    <img src={employeePictureFile ? URL.createObjectURL(employeePictureFile) : `data:image/jpeg;base64,${employee.EmployeePicture}`} alt="Avatar" className="w-full h-full object-cover" />
                                ) : (
                                    <svg className="w-10 h-10 text-emerald-300 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                                )}
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <span className="text-white text-xs font-bold">Upload</span>
                                </div>
                                <input type="file" id="EmployeePictureFile" name="EmployeePictureFile" accept="image/jpeg,image/jpg,image/png" className="hidden" onChange={handleFileChange} />
                            </label>

                            {(employeePictureFile || hasSavedPic) && (
                                <button type="button" onClick={() => handleRemoveImage('EmployeePicture')} className="mt-4 px-4 py-1.5 bg-red-50 text-red-500 hover:bg-red-100 rounded-lg text-xs font-bold transition-colors">
                                    Remove Photo
                                </button>
                            )}
                        </div>

                        {/* Basic Details */}
                        <div className="col-span-1 md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <div><label className={labelClasses}>Full Name <span className="text-red-500">*</span></label><input type="text" name="Name" className={inputClasses} value={employee.Name} onChange={handleChange} required /></div>
                            <div><label className={labelClasses}>Email Address</label><input type="email" name="Email" className={inputClasses} value={employee.Email} onChange={handleChange} /></div>
                            <div><label className={labelClasses}>CNIC (13 Digits) <span className="text-red-500">*</span></label><input type="text" name="CNIC" className={inputClasses} value={employee.CNIC} onChange={handleChange} required /></div>
                            <div><label className={labelClasses}>Contact Number <span className="text-red-500">*</span></label><input type="text" name="Contact" className={inputClasses} value={employee.Contact} onChange={handleChange} required /></div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                        <div><label className={labelClasses}>Gender <span className="text-red-500">*</span></label>
                            <select name="Gender" className={inputClasses} value={employee.Gender} onChange={handleChange} required>
                                <option value="Male">Male</option><option value="Female">Female</option>
                            </select>
                        </div>
                        <div><label className={labelClasses}>Date of Birth <span className="text-red-500">*</span></label><input type="date" name="DOB" className={inputClasses} value={employee.DOB || ''} onChange={handleChange} required /></div>
                        <div><label className={labelClasses}>Date of Joining <span className="text-red-500">*</span></label><input type="date" name="DOJ" className={inputClasses} value={employee.DOJ || ''} onChange={handleChange} required /></div>
                        <div><label className={labelClasses}>Nationality</label><input type="text" name="Nationality" placeholder="e.g. Pakistani" className={inputClasses} value={employee.Nationality} onChange={handleChange} /></div>
                        <div className="md:col-span-2"><label className={labelClasses}>Complete Home Address <span className="text-red-500">*</span></label><input type="text" name="Address" className={inputClasses} value={employee.Address} onChange={handleChange} required /></div>
                    </div>

                    <div className="bg-emerald-50/50 p-6 md:p-8 rounded-[2rem] border border-emerald-100 mb-8">
                        <h5 className={sectionTitleClasses}>Employment & Tax Details</h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                            <div><label className={labelClasses}>Monthly Salary <span className="text-red-500">*</span></label><div className="relative mt-1"><span className="absolute inset-y-0 left-0 flex items-center pl-4 text-emerald-600 font-bold">Rs.</span><input type="number" name="Salary" className={`${inputClasses} pl-12 mt-0`} value={employee.Salary} onChange={handleChange} required /></div></div>
                            <div><label className={labelClasses}>Pay Frequency</label>
                                <select name="PayFrequency" className={inputClasses} value={employee.PayFrequency} onChange={handleChange}>
                                    <option value="Monthly">Monthly</option><option value="Weekly">Weekly</option>
                                </select>
                            </div>
                            <div><label className={labelClasses}>Tax Code / NTN</label><input type="text" name="TaxCode_NTN" className={inputClasses} value={employee.TaxCode_NTN} onChange={handleChange} /></div>
                            <div><label className={labelClasses}>NI Number</label><input type="text" name="NINumber" className={inputClasses} value={employee.NINumber} onChange={handleChange} /></div>
                            <div><label className={labelClasses}>UTR Number</label><input type="text" name="UTRNumber" className={inputClasses} value={employee.UTRNumber} onChange={handleChange} /></div>
                        </div>
                    </div>

                    <div className="bg-gray-50/80 p-6 md:p-8 rounded-[2rem] border border-gray-200 mb-8">
                        <h5 className={sectionTitleClasses}>Bank Account Details</h5>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div><label className={labelClasses}>Bank Name</label><input type="text" name="BankName" className={inputClasses} value={employee.BankName} onChange={handleChange} /></div>
                            <div><label className={labelClasses}>Account Holder Name</label><input type="text" name="AccountHolderName" className={inputClasses} value={employee.AccountHolderName} onChange={handleChange} /></div>
                            <div><label className={labelClasses}>Account Number</label><input type="text" name="AccountNumber" className={inputClasses} value={employee.AccountNumber} onChange={handleChange} /></div>
                            <div><label className={labelClasses}>Branch Code / Sort Code</label><input type="text" name="SortCode" className={inputClasses} value={employee.SortCode} onChange={handleChange} /></div>
                            <div><label className={labelClasses}>IBAN</label><input type="text" name="IBAN" className={inputClasses} value={employee.IBAN} onChange={handleChange} /></div>
                            <div><label className={labelClasses}>Swift Code</label><input type="text" name="SwiftCode" className={inputClasses} value={employee.SwiftCode} onChange={handleChange} /></div>
                        </div>
                    </div>

                    {/* --- Section: KYC --- */}
                    <div className="bg-white/60 p-6 md:p-8 rounded-[2rem] border border-emerald-100 shadow-sm">
                        <div className="mb-6 border-b border-gray-200 pb-4">
                            <h5 className={sectionTitleClasses.replace('mb-6 border-b border-gray-200 pb-3', '')}>
                                <svg className="w-6 h-6 mr-2 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                                Identity Documents (KYC)
                            </h5>
                            <p className="text-gray-500 text-sm">Max <span className="font-bold text-emerald-700">200 KB</span> per file. Accepted formats: JPEG, PNG, PDF</p>
                        </div>

                        {/* 2x2 Grid for 4 Documents */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            
                            {/* ID CARD */}
                            <div className="relative group">
                                <label className={`${labelClasses} mb-2`}>National ID Card <span className="text-red-500">*</span></label>
                                <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-emerald-200 hover:border-emerald-400">
                                    <input type="file" id="IdCardFile" name="IdCardFile" accept="image/jpeg,image/jpg,image/png,application/pdf" className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-6 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 transition-all cursor-pointer mb-3" onChange={handleFileChange} required={!employee.EmpID || (!hasSavedId && !idCardFile)} />
                                    {(idCardFile || hasSavedId) && (
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => handleView(idCardFile, hasSavedId ? employee.IdCard : null, idCardFileType)} className="flex-1 py-2 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800 flex justify-center items-center">View ID</button>
                                            <button type="button" onClick={() => handleRemoveImage('IdCard')} className="py-2 px-4 bg-red-100 text-red-600 rounded-xl text-sm font-semibold hover:bg-red-200">Delete</button>
                                        </div>
                                    )}
                                </div>
                            </div>
                            
                            {/* UTILITY BILL */}
                            <div className="relative group">
                                <label className={`${labelClasses} mb-2`}>Utility Bill <span className="text-red-500">*</span></label>
                                <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-emerald-200 hover:border-emerald-400">
                                    <input type="file" id="UtilityBillFile" name="UtilityBillFile" accept="image/jpeg,image/jpg,image/png,application/pdf" className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-6 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 transition-all cursor-pointer mb-3" onChange={handleFileChange} required={!employee.EmpID || (!hasSavedUtility && !utilityBillFile)} />
                                    {(utilityBillFile || hasSavedUtility) && (
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => handleView(utilityBillFile, hasSavedUtility ? employee.UtilityBill : null, utilityBillFileType)} className="flex-1 py-2 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800 flex justify-center items-center">View Bill</button>
                                            <button type="button" onClick={() => handleRemoveImage('UtilityBill')} className="py-2 px-4 bg-red-100 text-red-600 rounded-xl text-sm font-semibold hover:bg-red-200">Delete</button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* PASSPORT */}
                            <div className="relative group">
                                <label className={`${labelClasses} mb-2 text-gray-500`}>Passport Copy (Optional)</label>
                                <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-gray-200 hover:border-gray-400">
                                    <input type="file" id="PassportPictureFile" name="PassportPictureFile" accept="image/jpeg,image/jpg,image/png,application/pdf" className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-6 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-gray-50 file:text-gray-700 hover:file:bg-gray-100 transition-all cursor-pointer mb-3" onChange={handleFileChange} />
                                    {(passportFile || hasSavedPassport) && (
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => handleView(passportFile, hasSavedPassport ? employee.PassportPicture : null, passportFileType)} className="flex-1 py-2 bg-gray-600 text-white rounded-xl text-sm font-semibold hover:bg-gray-500 flex justify-center items-center">View Passport</button>
                                            <button type="button" onClick={() => handleRemoveImage('PassportPicture')} className="py-2 px-4 bg-red-50 text-red-500 hover:bg-red-100 rounded-xl text-sm font-semibold">Delete</button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* LICENCE */}
                            <div className="relative group">
                                <label className={`${labelClasses} mb-2 text-gray-500`}>Driving Licence (Optional)</label>
                                <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-gray-200 hover:border-gray-400">
                                    <input type="file" id="DrivingLicencePictureFile" name="DrivingLicencePictureFile" accept="image/jpeg,image/jpg,image/png,application/pdf" className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-6 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-gray-50 file:text-gray-700 hover:file:bg-gray-100 transition-all cursor-pointer mb-3" onChange={handleFileChange} />
                                    {(drivingLicenceFile || hasSavedLicence) && (
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => handleView(drivingLicenceFile, hasSavedLicence ? employee.DrivingLicencePicture : null, drivingLicenceFileType)} className="flex-1 py-2 bg-gray-600 text-white rounded-xl text-sm font-semibold hover:bg-gray-500 flex justify-center items-center">View Licence</button>
                                            <button type="button" onClick={() => handleRemoveImage('DrivingLicencePicture')} className="py-2 px-4 bg-red-50 text-red-500 hover:bg-red-100 rounded-xl text-sm font-semibold">Delete</button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    {/* --- Form Actions --- */}
                    <div className="mt-10 pt-8 flex flex-col sm:flex-row justify-end gap-4">
                        <button type="button" onClick={onCancel} className="px-8 py-3.5 bg-white border-2 border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 focus:outline-none focus:ring-4 focus:ring-gray-100 transition-all">Cancel</button>
                        <button type="submit" className="px-10 py-3.5 bg-emerald-600 text-white font-bold rounded-xl shadow-[0_8px_30px_rgb(5,150,105,0.3)] hover:bg-emerald-700 transform hover:-translate-y-1 transition-all">
                            {employee.EmpID ? 'Save Changes' : 'Register Employee'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EmployeeForm;
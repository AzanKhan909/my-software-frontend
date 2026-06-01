// src/Components/Attendance/DailyAttendanceSheet.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  getTodayAttendance, getSettings, updateSettings, 
  checkIn, checkOut, markLeave, deleteAttendance,
  bulkCheckIn, bulkCheckOut, bulkMarkLeave,
  getAttendanceReport, getHolidays, addHoliday, deleteHoliday as deleteHolidayApi
} from '../../services/AttendanceService';
import { getEmployees } from '../../services/EmployeeService';
import { 
  ClockIcon, CheckCircleIcon, XCircleIcon, UserGroupIcon,
  MagnifyingGlassIcon, ArrowPathIcon, CalendarDaysIcon,
  ExclamationTriangleIcon, Cog6ToothIcon, SunIcon,
  CheckIcon, DocumentArrowDownIcon, TableCellsIcon,
  ChevronUpIcon, ChevronDownIcon, ArrowsUpDownIcon,
  PlusIcon
} from '@heroicons/react/24/outline';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Helper function for date formatting
const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const DailyAttendanceSheet = () => {
  const [employees, setEmployees] = useState([]);
  const [attendanceData, setAttendanceData] = useState([]);
  const [settings, setSettings] = useState({ startTime: '09:00', endTime: '17:00' });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showSettings, setShowSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ startTime: '09:00', endTime: '17:00' });
  const [message, setMessage] = useState(null);
  const [actionLoading, setActionLoading] = useState({});
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState('asc');
  
  // Report Modal
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportRange, setReportRange] = useState('monthly');
  const [reportStartDate, setReportStartDate] = useState('');
  const [reportEndDate, setReportEndDate] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [useSelected, setUseSelected] = useState(false);
  
  // Holiday Modal
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [holidays, setHolidays] = useState([]);
  const [newHoliday, setNewHoliday] = useState({ date: '', name: '', holidayType: 'Company' });
  const [holidayYear, setHolidayYear] = useState(new Date().getFullYear());
  const [holidayDates, setHolidayDates] = useState(new Set());

  const tableRef = useRef(null);

  useEffect(() => { loadAllData(); }, []);
  useEffect(() => { if (showHolidayModal) fetchHolidays(); }, [showHolidayModal, holidayYear]);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [empRes, attRes, holidayRes] = await Promise.all([
        getEmployees().catch(() => ({ data: [] })),
        getTodayAttendance().catch(() => ({ data: { attendances: [], settings: { startTime: '09:00', endTime: '17:00' } } })),
        getHolidays(new Date().getFullYear()).catch(() => ({ data: [] }))
      ]);
      
      const empList = (empRes.data || []).map(emp => ({
        empID: emp.EmpID || emp.empID,
        name: emp.Name || emp.name || 'Unknown'
      }));
      setEmployees(empList);
      
      const responseData = attRes.data;
      setAttendanceData(responseData?.attendances || responseData || []);
      setSettings(responseData?.settings || { startTime: '09:00', endTime: '17:00' });
      setSettingsForm(responseData?.settings || { startTime: '09:00', endTime: '17:00' });
      
      const holidayDateSet = new Set();
      (holidayRes.data || []).forEach(h => {
        holidayDateSet.add(h.date?.split('T')[0] || h.date);
      });
      setHolidayDates(holidayDateSet);
      
      setSelectedIds(new Set());
      setSelectAll(false);
    } catch (err) {
      showMessage('Error loading data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchHolidays = async () => {
    try {
      const res = await getHolidays(holidayYear);
      const holidayList = (res.data || []).map(h => ({
        id: h.Id || h.id,
        date: h.date || h.Date,
        name: h.name || h.Name,
        holidayType: h.holidayType || h.HolidayType || 'Company'
      }));
      setHolidays(holidayList);
      
      const holidayDateSet = new Set();
      holidayList.forEach(h => {
        const dateStr = typeof h.date === 'string' ? h.date.split('T')[0] : h.date;
        holidayDateSet.add(dateStr);
      });
      setHolidayDates(holidayDateSet);
    } catch (err) { 
      console.error('Fetch holidays error:', err);
      setHolidays([]);
    }
  };

  const showMessage = (text, type) => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleSettingsSave = async () => {
    try {
      const res = await updateSettings(settingsForm);
      setSettings(res.data);
      setShowSettings(false);
      showMessage('Settings saved', 'success');
      loadAllData();
    } catch (err) { showMessage('Failed to save settings', 'error'); }
  };

  const handleAddHoliday = async () => {
    if (!newHoliday.date || !newHoliday.name) {
      showMessage('Date and name are required', 'error');
      return;
    }
    try {
      await addHoliday(newHoliday);
      showMessage('Holiday added', 'success');
      setNewHoliday({ date: '', name: '', holidayType: 'Company' });
      fetchHolidays();
      loadAllData();
    } catch (err) { 
      showMessage(err.response?.data?.message || 'Failed to add holiday', 'error'); 
    }
  };

  const handleDeleteHoliday = async (id) => {
    if (!id) {
      showMessage('Invalid holiday ID', 'error');
      return;
    }
    if (!window.confirm('Are you sure you want to delete this holiday?')) return;
    try {
      const res = await deleteHolidayApi(id);
      showMessage(res.data?.message || 'Holiday deleted', 'success');
      fetchHolidays();
      loadAllData();
    } catch (err) {
      console.error('Delete holiday error:', err);
      showMessage(err.response?.data?.message || 'Failed to delete holiday', 'error');
    }
  };

  const setReportDateRange = (range) => {
    setReportRange(range);
    const today = new Date();
    let start, end;
    if (range === 'weekly') {
      start = new Date(today);
      const day = today.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      start.setDate(today.getDate() + diff);
      end = new Date(start);
      end.setDate(start.getDate() + 6);
    } else if (range === 'monthly') {
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    } else if (range === 'annual') {
      start = new Date(today.getFullYear(), 0, 1);
      end = new Date(today.getFullYear(), 11, 31);
    }
    setReportStartDate(start.toISOString().split('T')[0]);
    setReportEndDate(end.toISOString().split('T')[0]);
  };

  const attendanceMap = useMemo(() => {
    const map = {};
    (attendanceData || []).forEach(att => {
      const id = att.empID || att.EmpID;
      if (id) map[id] = att;
    });
    return map;
  }, [attendanceData]);

  const isTodayHoliday = useMemo(() => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const isSunday = today.getDay() === 0;
    const isCustomHoliday = holidayDates.has(todayStr);
    return isSunday || isCustomHoliday;
  }, [holidayDates]);

  const processedEmployees = useMemo(() => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const isSunday = today.getDay() === 0;
    const isHoliday = isSunday || holidayDates.has(todayStr);
    
    let data = employees.map(emp => {
      const att = attendanceMap[emp.empID];
      const hasAttendance = !!att;
      const hasCheckIn = hasAttendance && !!(att.checkIn || att.CheckIn);
      const hasCheckOut = hasAttendance && !!(att.checkOut || att.CheckOut);
      
      let status = 'Absent';
      if (hasAttendance) {
        status = att.status || att.Status || 'Present';
      } else if (isHoliday) {
        status = 'Holiday';
      }
      
      return { 
        ...emp, 
        attendanceID: att?.attendanceID || att?.AttendanceID || null, 
        status, 
        hasCheckIn, 
        hasCheckOut, 
        checkIn: att?.checkIn || att?.CheckIn || null, 
        checkOut: att?.checkOut || att?.CheckOut || null, 
        workingHours: att?.workingHours || att?.WorkingHours || null, 
        overtimeHours: att?.overtimeHours || att?.OvertimeHours || null 
      };
    }).filter(emp => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        if (!emp.name.toLowerCase().includes(q) && !String(emp.empID).includes(q)) return false;
      }
      if (statusFilter === 'all') return true;
      if (statusFilter === 'present') return emp.status === 'Present';
      if (statusFilter === 'late') return emp.status === 'Late';
      if (statusFilter === 'absent') return emp.status === 'Absent';
      if (statusFilter === 'leave') return emp.status === 'Leave';
      if (statusFilter === 'holiday') return emp.status === 'Holiday';
      if (statusFilter === 'working') return emp.hasCheckIn && !emp.hasCheckOut;
      if (statusFilter === 'done') return emp.hasCheckOut;
      return true;
    });

    if (sortColumn) {
      data.sort((a, b) => {
        let valA, valB;
        switch (sortColumn) {
          case 'id': valA = a.empID; valB = b.empID; break;
          case 'name': valA = a.name.toLowerCase(); valB = b.name.toLowerCase(); break;
          case 'status': valA = a.status; valB = b.status; break;
          case 'checkIn': valA = a.checkIn || '9999-12-31'; valB = b.checkIn || '9999-12-31'; break;
          case 'checkOut': valA = a.checkOut || '9999-12-31'; valB = b.checkOut || '9999-12-31'; break;
          case 'hours': valA = a.workingHours || -1; valB = b.workingHours || -1; break;
          case 'ot': valA = a.overtimeHours || -1; valB = b.overtimeHours || -1; break;
          default: return 0;
        }
        if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return data;
  }, [employees, attendanceMap, searchTerm, statusFilter, sortColumn, sortDirection, holidayDates]);

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const SortIcon = ({ column }) => {
    if (sortColumn !== column) return <ArrowsUpDownIcon className="w-3 h-3 opacity-30" />;
    return sortDirection === 'asc' ? <ChevronUpIcon className="w-3 h-3" /> : <ChevronDownIcon className="w-3 h-3" />;
  };

  const stats = useMemo(() => {
    const attList = attendanceData || [];
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const isSunday = today.getDay() === 0;
    const isHoliday = isSunday || holidayDates.has(todayStr);
    
    const presentCount = attList.filter(a => (a.status || a.Status) === 'Present').length;
    const lateCount = attList.filter(a => (a.status || a.Status) === 'Late').length;
    const leaveCount = attList.filter(a => (a.status || a.Status) === 'Leave').length;
    const absentCount = isHoliday ? 0 : employees.length - attList.length;
    const holidayCount = isHoliday ? employees.length - attList.length : 0;
    const workingCount = attList.filter(a => (a.checkIn || a.CheckIn) && !(a.checkOut || a.CheckOut)).length;
    const doneCount = attList.filter(a => (a.checkOut || a.CheckOut)).length;
    
    return {
      total: employees.length,
      present: presentCount,
      late: lateCount,
      absent: absentCount,
      leave: leaveCount,
      holiday: holidayCount,
      working: workingCount,
      done: doneCount
    };
  }, [employees, attendanceData, holidayDates]);

  const handleAction = async (empId, action) => {
    setActionLoading(prev => ({ ...prev, [empId]: true }));
    try {
      if (action === 'checkin') { 
        const res = await checkIn(empId); 
        showMessage(res.data?.message || 'Checked in', 'success'); 
      }
      else if (action === 'checkout') { 
        const res = await checkOut(empId); 
        showMessage(`Checked out - ${res.data?.workingHours || 0}h`, 'success'); 
      }
      else if (action === 'leave') { 
        await markLeave(empId, new Date().toISOString().split('T')[0]); 
        showMessage('Marked on leave', 'success'); 
      }
      else if (action === 'delete') { 
        const att = attendanceMap[empId]; 
        const attId = att?.attendanceID || att?.AttendanceID; 
        if (attId) { 
          await deleteAttendance(attId); 
          showMessage('Record deleted', 'success'); 
        } 
      }
      await loadAllData();
    } catch (err) { 
      showMessage(err.response?.data?.message || 'Action failed', 'error'); 
    }
    finally { setActionLoading(prev => ({ ...prev, [empId]: false })); }
  };

  const toggleSelect = (empId) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(empId)) newSet.delete(empId); else newSet.add(empId);
    setSelectedIds(newSet);
  };

  const toggleSelectAll = () => {
    if (selectAll) { 
      setSelectedIds(new Set()); 
    } else { 
      setSelectedIds(new Set(processedEmployees.map(e => e.empID))); 
    }
    setSelectAll(!selectAll);
  };

  const handleBulk = async (action) => {
    if (selectedIds.size === 0) return showMessage('Select employees first', 'error');
    setBulkLoading(true);
    try {
      const ids = Array.from(selectedIds);
      let res;
      if (action === 'checkin') res = await bulkCheckIn(ids);
      else if (action === 'checkout') res = await bulkCheckOut(ids);
      else if (action === 'leave') res = await bulkMarkLeave(ids, new Date().toISOString().split('T')[0]);
      showMessage(res.data?.message || 'Done', 'success');
      setSelectedIds(new Set()); setSelectAll(false);
      loadAllData();
    } catch (err) { showMessage('Bulk action failed', 'error'); }
    finally { setBulkLoading(false); }
  };

  const fetchReportData = async () => {
    let empIds = '';
    if (useSelected && selectedIds.size > 0) {
      empIds = Array.from(selectedIds).join(',');
    }
    const params = { startDate: reportStartDate, endDate: reportEndDate };
    if (empIds) params.empIds = empIds;
    const res = await getAttendanceReport(params);
    return res.data;
  };

  const exportToExcel = async () => {
    setReportLoading(true);
    try {
      const data = await fetchReportData();
      if (!data || !data.reportData) throw new Error('No data received');
      
      const rows = [];
      data.reportData.forEach(emp => {
        rows.push({
          'Employee ID': emp.EmpID,
          'Employee Name': emp.Name,
          'Total Days': emp.summary.totalDays,
          'Working Days': emp.summary.workingDays,
          'Holiday Days': emp.summary.holidayDays,
          'Present Days': emp.summary.presentDays,
          'Late Days': emp.summary.lateDays,
          'Absent Days': emp.summary.absentDays,
          'Leave Days': emp.summary.leaveDays,
          'Attendance %': emp.summary.attendancePercentage + '%',
          'Working Hours': emp.summary.totalWorkingHours,
          'Overtime Hours': emp.summary.totalOvertimeHours
        });
      });
      
      const totalPresent = data.reportData.reduce((sum, e) => sum + e.summary.presentDays, 0);
      const totalLate = data.reportData.reduce((sum, e) => sum + e.summary.lateDays, 0);
      const totalAbsent = data.reportData.reduce((sum, e) => sum + e.summary.absentDays, 0);
      const totalLeave = data.reportData.reduce((sum, e) => sum + e.summary.leaveDays, 0);
      const totalHolidays = data.reportData.reduce((sum, e) => sum + e.summary.holidayDays, 0);
      const totalWorkHrs = data.reportData.reduce((sum, e) => sum + e.summary.totalWorkingHours, 0);
      const totalOT = data.reportData.reduce((sum, e) => sum + e.summary.totalOvertimeHours, 0);
      
      rows.push({
        'Employee ID': 'TOTAL',
        'Employee Name': `${data.totalEmployees} Employees`,
        'Total Days': '',
        'Working Days': '',
        'Holiday Days': Math.round(totalHolidays / Math.max(data.totalEmployees, 1)),
        'Present Days': totalPresent,
        'Late Days': totalLate,
        'Absent Days': totalAbsent,
        'Leave Days': totalLeave,
        'Attendance %': '',
        'Working Hours': totalWorkHrs,
        'Overtime Hours': totalOT
      });
      
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [
        { wch: 12 }, { wch: 25 }, { wch: 11 }, { wch: 13 }, 
        { wch: 13 }, { wch: 13 }, { wch: 11 }, { wch: 13 }, 
        { wch: 11 }, { wch: 13 }, { wch: 14 }, { wch: 14 }
      ];
      
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Attendance Report');
      XLSX.writeFile(wb, `Attendance_Report_${data.dateRange.startDate}_to_${data.dateRange.endDate}.xlsx`);
      showMessage('Excel exported!', 'success');
    } catch (err) {
      console.error('Excel export error:', err);
      showMessage('Export failed: ' + (err.message || 'Unknown error'), 'error');
    }
    finally { setReportLoading(false); setShowReportModal(false); }
  };

    const exportToPDF = async () => {
    setReportLoading(true);
    try {
      const data = await fetchReportData();
      if (!data || !data.reportData) throw new Error('No data received from server');
      
      const doc = new jsPDF('landscape', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      
      // Calculate totals
      const totalPresent = data.reportData.reduce((sum, e) => sum + e.summary.presentDays, 0);
      const totalLate = data.reportData.reduce((sum, e) => sum + e.summary.lateDays, 0);
      const totalAbsent = data.reportData.reduce((sum, e) => sum + e.summary.absentDays, 0);
      const totalLeave = data.reportData.reduce((sum, e) => sum + e.summary.leaveDays, 0);
      const totalHolidays = data.reportData.reduce((sum, e) => sum + e.summary.holidayDays, 0);
      
      // ===== SIMPLE HEADER =====
      doc.setFontSize(16);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text('Attendance Report', pageWidth / 2, 15, { align: 'center' });
      
      // Line under title
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.5);
      doc.line(60, 18, pageWidth - 60, 18);
      
      // Period info
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text('Period: ' + data.dateRange.startDate + ' to ' + data.dateRange.endDate, 14, 26);
      doc.text('Employees: ' + data.totalEmployees, pageWidth / 2, 26);
      doc.text('Holidays: ' + (data.totalHolidays || 0), pageWidth - 60, 26);
      
      // ===== SIMPLE STATS =====
      let statsY = 34;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text('Summary:', 14, statsY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const avgHoliday = Math.round(totalHolidays / Math.max(data.totalEmployees, 1));
      doc.text('Present: ' + totalPresent + '    Late: ' + totalLate + '    Absent: ' + totalAbsent + '    Leave: ' + totalLeave + '    Holiday: ' + avgHoliday, 40, statsY);
      
      // ===== MAIN TABLE =====
      const tableData = [];
      data.reportData.forEach((emp) => {
        tableData.push([
          String(emp.EmpID),
          String(emp.Name || ''),
          String(emp.summary.totalDays),
          String(emp.summary.workingDays),
          String(emp.summary.holidayDays),
          String(emp.summary.presentDays),
          String(emp.summary.lateDays),
          String(emp.summary.absentDays),
          String(emp.summary.leaveDays),
          String(emp.summary.attendancePercentage) + '%',
          String(emp.summary.totalWorkingHours),
          String(emp.summary.totalOvertimeHours)
        ]);
      });
      
      // Total row
      tableData.push([
        'TOTAL',
        data.totalEmployees + ' Employees',
        '',
        '',
        String(avgHoliday),
        String(totalPresent),
        String(totalLate),
        String(totalAbsent),
        String(totalLeave),
        '',
        '',
        ''
      ]);
      
      autoTable(doc, {
        head: [['ID', 'Name', 'Days', 'Work', 'Holiday', 'Present', 'Late', 'Absent', 'Leave', 'Att%', 'Hours', 'OT']],
        body: tableData,
        startY: 40,
        theme: 'grid',
        styles: { 
          fontSize: 8, 
          cellPadding: 3,
          textColor: [50, 50, 50],
          lineColor: [200, 200, 200],
          lineWidth: 0.1
        },
        headStyles: { 
          fillColor: [240, 240, 240], 
          textColor: [0, 0, 0], 
          fontStyle: 'bold',
          fontSize: 8
        },
        alternateRowStyles: { fillColor: [250, 250, 250] },
        columnStyles: {
          0: { cellWidth: 12 },
          1: { cellWidth: 40 },
          2: { cellWidth: 12 },
          3: { cellWidth: 12 },
          4: { cellWidth: 14 },
          5: { cellWidth: 14 },
          6: { cellWidth: 12 },
          7: { cellWidth: 14 },
          8: { cellWidth: 12 },
          9: { cellWidth: 12 },
          10: { cellWidth: 14 },
          11: { cellWidth: 14 }
        }
      });
      
      // ===== EMPLOYEE DETAILS =====
      const maxDetail = Math.min(data.reportData.length, 10);
      
      for (let i = 0; i < maxDetail; i++) {
        const emp = data.reportData[i];
        doc.addPage();
        
        doc.setFontSize(14);
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'bold');
        doc.text(emp.Name + ' (ID: ' + emp.EmpID + ')', 14, 18);
        
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(80, 80, 80);
        doc.text(
          'Present: ' + emp.summary.presentDays + '  |  Late: ' + emp.summary.lateDays + 
          '  |  Absent: ' + emp.summary.absentDays + '  |  Leave: ' + emp.summary.leaveDays + 
          '  |  Holidays: ' + emp.summary.holidayDays + '  |  Attendance: ' + emp.summary.attendancePercentage + '%',
          14, 26
        );
        
        const detailRows = [];
        (emp.dailyDetails || []).forEach(d => {
          let checkInTime = '-';
          let checkOutTime = '-';
          if (d.checkIn) {
            try { checkInTime = new Date(d.checkIn).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }); } catch(e) {}
          }
          if (d.checkOut) {
            try { checkOutTime = new Date(d.checkOut).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }); } catch(e) {}
          }
          
          detailRows.push([
            String(d.date || ''),
            String((d.day || '').substring(0, 3)),
            String(d.status || ''),
            checkInTime,
            checkOutTime,
            d.workingHours != null ? String(d.workingHours) : '-',
            d.overtimeHours != null ? String(d.overtimeHours) : '-'
          ]);
        });
        
        autoTable(doc, {
          head: [['Date', 'Day', 'Status', 'In', 'Out', 'Hours', 'OT']],
          body: detailRows,
          startY: 32,
          theme: 'grid',
          styles: { 
            fontSize: 7, 
            cellPadding: 2,
            textColor: [50, 50, 50],
            lineColor: [200, 200, 200],
            lineWidth: 0.1
          },
          headStyles: { 
            fillColor: [240, 240, 240], 
            textColor: [0, 0, 0], 
            fontStyle: 'bold',
            fontSize: 7
          },
          columnStyles: {
            0: { cellWidth: 28 },
            1: { cellWidth: 14 },
            2: { cellWidth: 20 },
            3: { cellWidth: 20 },
            4: { cellWidth: 20 },
            5: { cellWidth: 16 },
            6: { cellWidth: 16 }
          },
          didDrawCell: function(hookData) {
            if (hookData.column.index === 2 && hookData.cell.raw) {
              var status = hookData.cell.raw;
              if (status === 'Present') {
                hookData.cell.styles.textColor = [0, 128, 0];
              } else if (status === 'Late') {
                hookData.cell.styles.textColor = [200, 150, 0];
              } else if (status === 'Absent') {
                hookData.cell.styles.textColor = [200, 0, 0];
              } else if (status === 'Leave') {
                hookData.cell.styles.textColor = [128, 0, 128];
              } else if (status === 'Holiday') {
                hookData.cell.styles.textColor = [0, 100, 200];
              }
            }
          }
        });
      }
      
      // Footer
      var footerY = pageHeight - 10;
      doc.setFontSize(7);
      doc.setTextColor(150, 150, 150);
      doc.setFont('helvetica', 'normal');
      doc.text('Generated on ' + new Date().toLocaleDateString('en-GB'), 14, footerY);
      
      doc.save('Attendance_Report_' + data.dateRange.startDate + '_to_' + data.dateRange.endDate + '.pdf');
      showMessage('PDF exported successfully!', 'success');
      
    } catch (err) {
      console.error('PDF export error:', err);
      showMessage('Export failed: ' + (err.message || 'Unknown error'), 'error');
    }
    finally { setReportLoading(false); setShowReportModal(false); }
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '--:--';
    try { return new Date(dateStr).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }); }
    catch { return '--:--'; }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Present': return <span className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-medium"><CheckCircleIcon className="w-3 h-3"/>Present</span>;
      case 'Late': return <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-medium"><ExclamationTriangleIcon className="w-3 h-3"/>Late</span>;
      case 'Leave': return <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium"><SunIcon className="w-3 h-3"/>Leave</span>;
      case 'Holiday': return <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium"><CalendarDaysIcon className="w-3 h-3"/>Holiday</span>;
      default: return <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-medium"><XCircleIcon className="w-3 h-3"/>Absent</span>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <p className="text-slate-500">Loading attendance data...</p>
        </div>
      </div>
    );
  }

  const canBulkAction = selectedIds.size > 0;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <CalendarDaysIcon className="w-7 h-7 text-emerald-600" />
                Daily Attendance Sheet
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                <span className="mx-2">|</span>
                Office: {settings.startTime} - {settings.endTime}
                {isTodayHoliday && <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs font-medium">Holiday</span>}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => { setSettingsForm(settings); setShowSettings(true); }} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-sm font-medium"><Cog6ToothIcon className="w-4 h-4" /> Settings</button>
              <button onClick={() => { setShowHolidayModal(true); }} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-sm font-medium"><CalendarDaysIcon className="w-4 h-4" /> Holidays</button>
              <button onClick={() => { setReportRange('monthly'); setReportDateRange('monthly'); setUseSelected(false); setShowReportModal(true); }} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-sm font-medium"><DocumentArrowDownIcon className="w-4 h-4" /> Reports</button>
              <button onClick={loadAllData} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-sm font-medium"><ArrowPathIcon className="w-4 h-4" /> Refresh</button>
            </div>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowSettings(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Office Hours Settings</h2>
            <div className="space-y-4">
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Start Time</label><input type="time" value={settingsForm.startTime} onChange={e => setSettingsForm(prev => ({ ...prev, startTime: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" /></div>
              <div><label className="block text-sm font-medium text-slate-700 mb-1">End Time</label><input type="time" value={settingsForm.endTime} onChange={e => setSettingsForm(prev => ({ ...prev, endTime: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" /></div>
              <p className="text-xs text-slate-500">15 min grace period for late marking.</p>
              <div className="flex gap-3 pt-4"><button onClick={() => setShowSettings(false)} className="flex-1 px-4 py-2 border rounded-lg text-sm">Cancel</button><button onClick={handleSettingsSave} className="flex-1 px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600">Save</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowReportModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Export Attendance Report</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Time Range</label>
                <div className="flex gap-2">
                  {['weekly', 'monthly', 'annual'].map(r => (
                    <button key={r} onClick={() => { setReportDateRange(r); setUseSelected(false); }} className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium capitalize ${reportRange === r ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{r}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-slate-700 mb-1">Start Date</label><input type="date" value={reportStartDate} onChange={e => setReportStartDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" /></div>
                <div><label className="block text-sm font-medium text-slate-700 mb-1">End Date</label><input type="date" value={reportEndDate} onChange={e => setReportEndDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" /></div>
              </div>
              {selectedIds.size > 0 && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={useSelected} onChange={e => setUseSelected(e.target.checked)} className="w-4 h-4 rounded text-emerald-600" />
                  <span className="text-sm text-slate-600">Export only selected employees ({selectedIds.size})</span>
                </label>
              )}
              <div className="flex gap-3 pt-4">
                <button onClick={() => setShowReportModal(false)} className="flex-1 px-4 py-2 border rounded-lg text-sm">Cancel</button>
                <button onClick={exportToExcel} disabled={reportLoading} className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"><TableCellsIcon className="w-4 h-4" /> Excel</button>
                <button onClick={exportToPDF} disabled={reportLoading} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2"><DocumentArrowDownIcon className="w-4 h-4" /> PDF</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Holiday Modal */}
      {showHolidayModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowHolidayModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-xl max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Manage Holidays</h2>
            <p className="text-xs text-slate-500 mb-4">Sundays are automatically treated as holidays.</p>
            <div className="mb-4 flex gap-2 items-end"><div><label className="block text-xs text-slate-500 mb-1">Year</label><input type="number" value={holidayYear} onChange={e => setHolidayYear(parseInt(e.target.value) || new Date().getFullYear())} className="w-20 px-3 py-2 border rounded-lg text-sm" /></div></div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 p-3 bg-slate-50 rounded-lg">
              <input type="date" value={newHoliday.date} onChange={e => setNewHoliday(prev => ({ ...prev, date: e.target.value }))} className="px-3 py-2 border rounded-lg text-sm" />
              <input type="text" placeholder="Holiday Name" value={newHoliday.name} onChange={e => setNewHoliday(prev => ({ ...prev, name: e.target.value }))} className="px-3 py-2 border rounded-lg text-sm" />
              <select value={newHoliday.holidayType} onChange={e => setNewHoliday(prev => ({ ...prev, holidayType: e.target.value }))} className="px-3 py-2 border rounded-lg text-sm"><option value="Company">Company Holiday</option><option value="Public">Public Holiday</option></select>
            </div>
            <button onClick={handleAddHoliday} className="w-full px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium mb-4 flex items-center justify-center gap-2 hover:bg-emerald-600"><PlusIcon className="w-4 h-4" /> Add Holiday</button>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-700 mb-2">Holidays for {holidayYear}</h3>
              {holidays.length === 0 ? <p className="text-sm text-slate-400 text-center py-4">No holidays added</p> : holidays.map(h => (
                <div key={h.id} className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-lg">
                  <div className="flex items-center gap-2 flex-wrap"><span className="text-sm font-medium">{new Date(h.date).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })}</span><span className="text-sm text-slate-600">- {h.name}</span><span className={`px-2 py-0.5 rounded text-xs font-medium ${h.holidayType === 'Public' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>{h.holidayType}</span></div>
                  <button onClick={() => handleDeleteHoliday(h.id)} className="p-1.5 hover:bg-red-100 rounded-lg text-red-400 hover:text-red-600" title="Delete"><XCircleIcon className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-8 gap-3">
          <StatCard key="total" icon={UserGroupIcon} bg="bg-slate-50" border="border-slate-200" text="text-slate-600" label="Total" value={stats.total} />
          <StatCard key="present" icon={CheckCircleIcon} bg="bg-emerald-50" border="border-emerald-200" text="text-emerald-600" label="Present" value={stats.present} />
          <StatCard key="late" icon={ExclamationTriangleIcon} bg="bg-amber-50" border="border-amber-200" text="text-amber-600" label="Late" value={stats.late} />
          <StatCard key="absent" icon={XCircleIcon} bg="bg-red-50" border="border-red-200" text="text-red-600" label="Absent" value={stats.absent} />
          <StatCard key="leave" icon={SunIcon} bg="bg-purple-50" border="border-purple-200" text="text-purple-600" label="Leave" value={stats.leave} />
          <StatCard key="holiday" icon={CalendarDaysIcon} bg="bg-blue-50" border="border-blue-200" text="text-blue-600" label="Holiday" value={stats.holiday} />
          <StatCard key="working" icon={ClockIcon} bg="bg-cyan-50" border="border-cyan-200" text="text-cyan-600" label="Working" value={stats.working} />
          <StatCard key="done" icon={CheckCircleIcon} bg="bg-indigo-50" border="border-indigo-200" text="text-indigo-600" label="Done" value={stats.done} />
        </div>
      </div>

      {/* Bulk Actions */}
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 mb-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <span className="text-sm text-slate-500">{selectedIds.size > 0 ? <span className="font-medium text-slate-700">{selectedIds.size} selected</span> : 'Select employees for bulk actions'}</span>
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => handleBulk('checkin')} disabled={!canBulkAction || bulkLoading} className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 disabled:opacity-50 flex items-center gap-2"><CheckIcon className="w-4 h-4" /> Bulk Check In</button>
              <button onClick={() => handleBulk('checkout')} disabled={!canBulkAction || bulkLoading} className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 disabled:opacity-50 flex items-center gap-2"><ClockIcon className="w-4 h-4" /> Bulk Check Out</button>
              <button onClick={() => handleBulk('leave')} disabled={!canBulkAction || bulkLoading} className="px-4 py-2 bg-purple-500 text-white rounded-lg text-sm font-medium hover:bg-purple-600 disabled:opacity-50 flex items-center gap-2"><SunIcon className="w-4 h-4" /> Bulk Leave</button>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="relative flex-1 max-w-md">
              <MagnifyingGlassIcon className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" placeholder="Search name or ID..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div className="flex gap-2 flex-wrap">
              {[{ v: 'all', l: 'All' }, { v: 'absent', l: 'Absent' }, { v: 'working', l: 'Working' }, { v: 'done', l: 'Done' }, { v: 'present', l: 'Present' }, { v: 'late', l: 'Late' }, { v: 'leave', l: 'Leave' }, { v: 'holiday', l: 'Holiday' }].map(f => (
                <button key={f.v} onClick={() => setStatusFilter(f.v)} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${statusFilter === f.v ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{f.l}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 pb-8" ref={tableRef}>
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto max-h-[calc(100vh-500px)]">
            <table className="w-full">
              <thead className="sticky top-0 bg-slate-50 z-10">
                <tr className="border-b border-slate-200">
                  <th className="w-12 px-4 py-3"><input type="checkbox" checked={selectAll} onChange={toggleSelectAll} className="w-4 h-4 rounded border-slate-300 text-emerald-600" /></th>
                  <th onClick={() => handleSort('id')} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase cursor-pointer hover:bg-slate-100 select-none"><div className="flex items-center gap-1">ID <SortIcon column="id" /></div></th>
                  <th onClick={() => handleSort('name')} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase cursor-pointer hover:bg-slate-100 select-none"><div className="flex items-center gap-1">Employee <SortIcon column="name" /></div></th>
                  <th onClick={() => handleSort('status')} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase cursor-pointer hover:bg-slate-100 select-none"><div className="flex items-center gap-1">Status <SortIcon column="status" /></div></th>
                  <th onClick={() => handleSort('checkIn')} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase cursor-pointer hover:bg-slate-100 select-none"><div className="flex items-center gap-1">Check In <SortIcon column="checkIn" /></div></th>
                  <th onClick={() => handleSort('checkOut')} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase cursor-pointer hover:bg-slate-100 select-none"><div className="flex items-center gap-1">Check Out <SortIcon column="checkOut" /></div></th>
                  <th onClick={() => handleSort('hours')} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase cursor-pointer hover:bg-slate-100 select-none"><div className="flex items-center gap-1">Hours <SortIcon column="hours" /></div></th>
                  <th onClick={() => handleSort('ot')} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase cursor-pointer hover:bg-slate-100 select-none"><div className="flex items-center gap-1">OT <SortIcon column="ot" /></div></th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-slate-600 uppercase w-56">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {processedEmployees.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-12 text-slate-500"><UserGroupIcon className="w-12 h-12 mx-auto mb-3 text-slate-300" /><p className="font-medium">No employees found</p></td></tr>
                ) : (
                  processedEmployees.map(emp => (
                    <tr key={emp.empID} className={`hover:bg-slate-50 ${emp.status === 'Absent' ? 'bg-red-50/20' : emp.status === 'Leave' ? 'bg-purple-50/20' : emp.status === 'Holiday' ? 'bg-blue-50/20' : ''}`}>
                      <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.has(emp.empID)} onChange={() => toggleSelect(emp.empID)} className="w-4 h-4 rounded border-slate-300 text-emerald-600" /></td>
                      <td className="px-4 py-3"><span className="text-sm text-slate-500 font-mono">#{emp.empID}</span></td>
                      <td className="px-4 py-3"><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-xs font-bold">{emp.name?.charAt(0)?.toUpperCase() || '?'}</div><span className="text-sm font-medium text-slate-700 truncate max-w-[180px]">{emp.name}</span></div></td>
                      <td className="px-4 py-3">{getStatusBadge(emp.status)}</td>
                      <td className="px-4 py-3"><span className="text-sm text-slate-600">{formatTime(emp.checkIn)}</span></td>
                      <td className="px-4 py-3"><span className="text-sm text-slate-600">{formatTime(emp.checkOut)}</span></td>
                      <td className="px-4 py-3"><span className="text-sm font-medium">{emp.workingHours != null ? `${emp.workingHours}h` : '--'}</span></td>
                      <td className="px-4 py-3"><span className="text-sm text-amber-600 font-medium">{emp.overtimeHours ? `+${emp.overtimeHours}h` : '--'}</span></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          {emp.status === 'Holiday' ? <span className="text-xs text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg font-medium">Holiday</span> :
                           emp.hasCheckOut ? <span className="text-xs text-green-600 bg-green-50 px-3 py-1.5 rounded-lg font-medium">Done</span> :
                           emp.hasCheckIn ? <button onClick={() => handleAction(emp.empID, 'checkout')} disabled={actionLoading[emp.empID]} className="px-4 py-1.5 bg-blue-500 text-white rounded-lg text-xs font-medium hover:bg-blue-600 disabled:opacity-50">{actionLoading[emp.empID] ? '...' : 'Check Out'}</button> :
                           <div className="flex gap-1.5"><button onClick={() => handleAction(emp.empID, 'checkin')} disabled={actionLoading[emp.empID]} className="px-4 py-1.5 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 disabled:opacity-50">{actionLoading[emp.empID] ? '...' : 'Check In'}</button><button onClick={() => handleAction(emp.empID, 'leave')} disabled={actionLoading[emp.empID]} className="px-4 py-1.5 bg-purple-100 text-purple-700 rounded-lg text-xs font-medium hover:bg-purple-200 disabled:opacity-50">Leave</button></div>}
                          {emp.attendanceID && <button onClick={() => handleAction(emp.empID, 'delete')} className="p-1.5 hover:bg-red-100 rounded-lg text-red-400"><XCircleIcon className="w-4 h-4" /></button>}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            <span className="text-sm text-slate-500">Showing <strong>{processedEmployees.length}</strong> of <strong>{employees.length}</strong>{statusFilter !== 'all' && <span className="ml-2 text-xs">| {statusFilter}</span>}</span>
          </div>
        </div>
      </div>

      {/* Toast */}
      {message && (
        <div className={`fixed bottom-6 right-6 z-50 px-6 py-3 rounded-xl shadow-lg flex items-center gap-2 animate-slide-up ${message.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
          {message.type === 'success' ? <CheckCircleIcon className="w-5 h-5" /> : <XCircleIcon className="w-5 h-5" />}
          <span className="font-medium">{message.text}</span>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ icon: Icon, bg, border, text, label, value }) => (
  <div className={`rounded-xl p-4 border ${bg} ${border}`}>
    <div className="flex items-center gap-2"><Icon className={`w-4 h-4 ${text}`} /><span className={`text-xs font-medium ${text}`}>{label}</span></div>
    <p className="text-2xl font-bold text-slate-800 mt-1">{value}</p>
  </div>
);

export default DailyAttendanceSheet;
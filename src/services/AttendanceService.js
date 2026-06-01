// src/services/AttendanceService.js
import axios from 'axios';

const API_URL = "https://localhost:44324/api/Attendance";

export const getTodayAttendance = () => axios.get(`${API_URL}/today`);
export const getSettings = () => axios.get(`${API_URL}/settings`);
export const updateSettings = (data) => axios.put(`${API_URL}/settings`, data);

export const getAttendanceReport = (params) => axios.get(`${API_URL}/report`, { params });

export const checkIn = (empId) => axios.post(`${API_URL}/checkin`, { empID: empId });
export const checkOut = (empId) => axios.post(`${API_URL}/checkout`, { empID: empId });
export const markLeave = (empId, date, remarks = null) => axios.post(`${API_URL}/mark-leave`, { empID: empId, date, remarks });

export const bulkCheckIn = (empIds) => axios.post(`${API_URL}/bulk-checkin`, { empIDs: empIds });
export const bulkCheckOut = (empIds) => axios.post(`${API_URL}/bulk-checkout`, { empIDs: empIds });
export const bulkMarkLeave = (empIds, date, remarks = null) => axios.post(`${API_URL}/bulk-mark-leave`, { empIDs: empIds, date, remarks });

export const deleteAttendance = (id) => axios.delete(`${API_URL}/${id}`);

// Holidays
export const getHolidays = (year) => axios.get(`${API_URL}/holidays`, { params: { year } });
export const addHoliday = (data) => axios.post(`${API_URL}/holidays`, data);
export const deleteHoliday = (id) => axios.delete(`${API_URL}/holidays/${id}`);
// src/services/EmployeeService.js
import api from './axiosConfig';

// NO NEED for API_URL - axiosConfig handles it
const ENDPOINT = "/Employee";

export const getEmployees = () => api.get(ENDPOINT);

export const addEmployee = (formData) => api.post(ENDPOINT, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
});

export const updateEmployee = (id, formData) => api.put(`${ENDPOINT}/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
});

export const deleteEmployee = (id) => api.delete(`${ENDPOINT}/${id}`);
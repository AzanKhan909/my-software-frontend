// src/services/B2BSaleInvoiceService.js
import axios from 'axios';

const API_URL = 'https://localhost:44324/api/B2BSaleInvoice';

// ✅ Multi-Tenant API Client setup
const apiClient = axios.create();

apiClient.interceptors.request.use(
    (config) => {
        const tenantId = localStorage.getItem('tenantId'); 
        const token = localStorage.getItem('token'); 

        if (tenantId) config.headers['X-Tenant-Id'] = tenantId;
        if (token) config.headers['Authorization'] = `Bearer ${token}`;

        return config;
    },
    (error) => Promise.reject(error)
);

export const getNextInvoiceNumber = async () => {
    const response = await apiClient.get(`${API_URL}/next-invoice-number`);
    return response.data;
};

export const getDashboardStats = async () => {
    const response = await apiClient.get(`${API_URL}/dashboard`);
    return response.data;
};

export const getAllInvoices = async () => {
    const response = await apiClient.get(API_URL);
    return response.data;
};

export const getInvoiceById = async (id) => {
    const response = await apiClient.get(`${API_URL}/${id}`);
    return response.data;
};

export const createInvoice = async (data) => {
    const response = await apiClient.post(API_URL, data);
    return response.data;
};

export const updateInvoice = async (id, data) => {
    const response = await apiClient.put(`${API_URL}/${id}`, data);
    return response.data;
};

export const deleteInvoice = async (id) => {
    await apiClient.delete(`${API_URL}/${id}`);
};

export const getPayments = async (invoiceId) => {
    const response = await apiClient.get(`${API_URL}/${invoiceId}/payments`);
    return response.data;
};

export const addPayment = async (invoiceId, data) => {
    const response = await apiClient.post(`${API_URL}/${invoiceId}/payments`, data);
    return response.data;
};

export const deletePayment = async (paymentId) => {
    const response = await apiClient.delete(`${API_URL}/payments/${paymentId}`);
    return response.data;
};

// Settings
export const getB2BSaleSettings = async () => {
    return await apiClient.get(`${API_URL}/b2b-sale-settings`);
};

export const updateB2BSaleSettings = async (settings) => {
    return await apiClient.put(`${API_URL}/b2b-sale-settings`, settings);
};

export default {
    getNextInvoiceNumber, getDashboardStats, getAllInvoices, getInvoiceById,
    createInvoice, updateInvoice, deleteInvoice, getPayments, addPayment, deletePayment,
    getB2BSaleSettings, updateB2BSaleSettings
};
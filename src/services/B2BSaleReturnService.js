// src/services/B2BSaleReturnService.js
import axios from 'axios';

const API_URL = 'https://localhost:44324/api/B2BSaleReturn';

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

export const getNextReturnNumber = async () => {
    const response = await apiClient.get(`${API_URL}/next-return-number`);
    return response.data;
};

export const getInvoiceByNumber = async (invoiceNumber) => {
    const response = await apiClient.get(`${API_URL}/invoice/${invoiceNumber}`);
    return response.data;
};

export const getDashboardStats = async () => {
    const response = await apiClient.get(`${API_URL}/dashboard`);
    return response.data;
};

export const getAllReturns = async () => {
    const response = await apiClient.get(API_URL);
    return response.data;
};

export const getReturnById = async (id) => {
    const response = await apiClient.get(`${API_URL}/${id}`);
    return response.data;
};

export const createReturn = async (data) => {
    const response = await apiClient.post(API_URL, data);
    return response.data;
};

export const updateReturn = async (id, data) => {
    const response = await apiClient.put(`${API_URL}/${id}`, data);
    return response.data;
};

export const deleteReturn = async (id) => {
    await apiClient.delete(`${API_URL}/${id}`);
};

export const completeReturn = async (id) => {
    const response = await apiClient.put(`${API_URL}/${id}/complete`);
    return response.data;
};

// Settings
export const getB2BReturnSettings = async () => {
    return await apiClient.get(`${API_URL}/b2b-return-settings`);
};

export const updateB2BReturnSettings = async (settings) => {
    return await apiClient.put(`${API_URL}/b2b-return-settings`, settings);
};
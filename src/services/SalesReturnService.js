// src/services/SalesReturnService.js
import axios from 'axios';

const API_URL = 'https://localhost:44324/api/SaleReturn'; 

// ==========================================
// AXIOS MULTI-TENANT CONFIGURATION
// ==========================================
const apiClient = axios.create();

apiClient.interceptors.request.use(
    (config) => {
        const tenantId = localStorage.getItem('tenantId'); 
        const token = localStorage.getItem('token'); 

        if (tenantId) {
            config.headers['X-Tenant-Id'] = tenantId;
        }

        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// ==========================================
// SETTINGS ENDPOINTS (✅ NEW)
// ==========================================

export const getPOSReturnSettings = async () => {
    return await apiClient.get(`${API_URL}/pos-return-settings`);
};

export const updatePOSReturnSettings = async (settings) => {
    return await apiClient.put(`${API_URL}/pos-return-settings`, settings);
};

// ==========================================
// RETURN ENDPOINTS
// ==========================================

export const getReturns = async () => {
    return await apiClient.get(API_URL);
};

export const getReturn = async (returnNo) => {
    return await apiClient.get(`${API_URL}/${returnNo}`);
};

export const processReturn = async (returnData) => {
    return await apiClient.post(API_URL, returnData);
};

export const updateReturn = async (returnNo, returnData) => {
    return await apiClient.put(`${API_URL}/${returnNo}`, returnData);
};

export const deleteReturn = async (returnNo) => {
    return await apiClient.delete(`${API_URL}/${returnNo}`);
};
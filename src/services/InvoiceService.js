// InvoiceService.js
import axios from 'axios';

// Base URLs
const API_URL = 'https://localhost:44324/api/Sales'; 
const PRODUCT_API_URL = 'https://localhost:44324/api/inventory/products'; 
const RETURN_API_URL = 'https://localhost:44324/api/SaleReturn'; 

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

export const getPOSSettings = async () => {
    return await apiClient.get(`${API_URL}/pos-settings`);
};

export const updatePOSSettings = async (settings) => {
    return await apiClient.put(`${API_URL}/pos-settings`, settings);
};

// ==========================================
// SALES / INVOICE ENDPOINTS
// ==========================================

export const getInvoices = async () => {
    return await apiClient.get(API_URL);
};

export const getSales = getInvoices;

export const getInvoice = async (invoiceNo) => {
    return await apiClient.get(`${API_URL}/${invoiceNo}`);
};

export const createSale = async (saleData) => {
    return await apiClient.post(`${API_URL}/checkout`, saleData);
};

export const deleteInvoice = async (invoiceNo) => {
    return await apiClient.delete(`${API_URL}/${invoiceNo}`);
};

// ==========================================
// PRODUCT ENDPOINTS 
// ==========================================

export const getActiveProducts = async () => {
    return await apiClient.get(PRODUCT_API_URL); 
};

export const getProducts = getActiveProducts;

// ==========================================
// SALE RETURN ENDPOINTS
// ==========================================

export const getSaleReturns = () => {
    return apiClient.get(RETURN_API_URL); 
};

export const saveSaleReturn = (payload) => {
    return apiClient.post(RETURN_API_URL, payload);
};

export const updateSaleReturn = (returnNo, payload) => {
    return apiClient.put(`${RETURN_API_URL}/${returnNo}`, payload);
};

export const deleteSaleReturn = (returnNo) => {
    return apiClient.delete(`${RETURN_API_URL}/${returnNo}`);
};
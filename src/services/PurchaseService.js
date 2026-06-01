// src/services/PurchaseService.js
import api from './axiosConfig';

// Endpoints
const ENDPOINT = '/Purchase';
const RETURN_ENDPOINT = '/PurchaseReturn';
const INVENTORY_ENDPOINT = '/Inventory';

// ==========================================
// INVENTORY ENDPOINTS
// ==========================================
export const getProducts = () => api.get(`${INVENTORY_ENDPOINT}/products`);

// ==========================================
// INVENTORY PURCHASE ENDPOINTS
// ==========================================
// ✅ UPDATED: Server-side pagination & search support
export const getPurchases = (page = 1, pageSize = 20, search = '') => 
    api.get(`${ENDPOINT}?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`);

export const getPurchase = (billNo) => api.get(`${ENDPOINT}/${billNo}`);

export const savePurchase = (formData) => api.post(ENDPOINT, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
});

export const updatePurchase = (billNo, formData) => api.put(`${ENDPOINT}/${billNo}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
});

export const deletePurchase = (billNo) => api.delete(`${ENDPOINT}/${billNo}`);

export const addPaymentToBill = (billNo, paymentData) => api.post(`${ENDPOINT}/${billNo}/payments`, paymentData);

export const deletePaymentFromBill = (billNo, paymentId) => api.delete(`${ENDPOINT}/${billNo}/payments/${paymentId}`);

// ==========================================
// PURCHASE SETTINGS
// ==========================================
export const getPurchaseSettings = () => api.get(`${ENDPOINT}/purchase-settings`);

export const updatePurchaseSettings = (data) => api.put(`${ENDPOINT}/purchase-settings`, data);

// ==========================================
// INVOICE FILE
// ==========================================
export const getInvoiceFile = (billNo) => api.get(`${ENDPOINT}/${billNo}/invoice`, { 
    responseType: 'blob' 
});

// ==========================================
// PURCHASE RETURNS ENDPOINTS
// ==========================================
export const getPurchaseReturns = () => api.get(RETURN_ENDPOINT);
export const getPurchaseReturn = (returnNo) => api.get(`${RETURN_ENDPOINT}/${returnNo}`);
export const savePurchaseReturn = (returnData) => api.post(RETURN_ENDPOINT, returnData);
export const updatePurchaseReturn = (returnNo, returnData) => api.put(`${RETURN_ENDPOINT}/${returnNo}`, returnData);
export const deletePurchaseReturn = (returnNo) => api.delete(`${RETURN_ENDPOINT}/${returnNo}`);

// Purchase Return Settings
export const getPurchaseReturnSettings = () => api.get(`${RETURN_ENDPOINT}/purchase-return-settings`);
export const updatePurchaseReturnSettings = (data) => api.put(`${RETURN_ENDPOINT}/purchase-return-settings`, data);
// src/services/B2BPurchaseService.js
import api from './axiosConfig';

const ENDPOINT = '/B2BPurchase';

export const getNextBillNumber = () => api.get(`${ENDPOINT}/next-bill-number`);

export const getB2BPurchases = () => api.get(ENDPOINT);

export const getB2BPurchase = (billNo) => api.get(`${ENDPOINT}/${billNo}`);

export const saveB2BPurchase = (formData) => api.post(ENDPOINT, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
});

export const updateB2BPurchase = (billNo, formData) => api.put(`${ENDPOINT}/${billNo}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
});

export const deleteB2BPurchase = (billNo) => api.delete(`${ENDPOINT}/${billNo}`);

export const addPaymentToB2BBill = (billNo, paymentData) => api.post(`${ENDPOINT}/${billNo}/payments`, paymentData);

export const deletePaymentFromB2BBill = (billNo, paymentId) => api.delete(`${ENDPOINT}/${billNo}/payments/${paymentId}`);

export const getB2BInvoiceFile = (billNo) => api.get(`${ENDPOINT}/${billNo}/invoice`, {
    responseType: 'blob'
});

// ==========================================
// B2B PURCHASE SETTINGS
// ==========================================
export const getB2BPurchaseSettings = () => api.get(`${ENDPOINT}/b2b-purchase-settings`);
export const updateB2BPurchaseSettings = (data) => api.put(`${ENDPOINT}/b2b-purchase-settings`, data);
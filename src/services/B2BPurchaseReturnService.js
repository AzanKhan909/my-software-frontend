// src/services/B2BPurchaseReturnService.js
import api from './axiosConfig';

const ENDPOINT = '/B2BPurchaseReturn';

export const getB2BPurchaseReturns = () => api.get(ENDPOINT);

export const getB2BPurchaseReturn = (returnNo) => api.get(`${ENDPOINT}/${returnNo}`);

export const saveB2BPurchaseReturn = (returnData) => api.post(ENDPOINT, returnData);

export const updateB2BPurchaseReturn = (returnNo, returnData) => api.put(`${ENDPOINT}/${returnNo}`, returnData);

export const deleteB2BPurchaseReturn = (returnNo) => api.delete(`${ENDPOINT}/${returnNo}`);

// ==========================================
// B2B PURCHASE RETURN SETTINGS
// ==========================================
export const getB2BPurchaseReturnSettings = () => api.get(`${ENDPOINT}/b2b-purchase-return-settings`);
export const updateB2BPurchaseReturnSettings = (data) => api.put(`${ENDPOINT}/b2b-purchase-return-settings`, data);
// src/services/SupplierService.js
import api from './axiosConfig';

const ENDPOINT = '/Supplier';

export const getSuppliers = (type = null) => {
    const url = type ? `${ENDPOINT}?type=${type}` : ENDPOINT;
    return api.get(url);
};

export const getInventorySuppliers = () => api.get(`${ENDPOINT}/inventory`);

export const getB2BSuppliers = () => api.get(`${ENDPOINT}/b2b`);

export const getSupplier = (id) => api.get(`${ENDPOINT}/${id}`);

export const createSupplier = (supplierData) => api.post(ENDPOINT, supplierData);

export const updateSupplier = (id, supplierData) => api.put(`${ENDPOINT}/${id}`, supplierData);

export const deleteSupplier = (id) => api.delete(`${ENDPOINT}/${id}`);

export const updateSupplierStats = (statsData) => api.post(`${ENDPOINT}/update-stats`, statsData);
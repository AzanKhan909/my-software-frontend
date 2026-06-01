// src/services/InventoryService.js
import api from './axiosConfig';

const ENDPOINT = '/Inventory';

// ==========================
// CATEGORY API CALLS
// ==========================
export const getCategories = () => api.get(`${ENDPOINT}/categories`);
export const addCategory = (data) => api.post(`${ENDPOINT}/categories`, data);
export const deleteCategory = (id) => api.delete(`${ENDPOINT}/categories/${id}`);
export const addBulkCategories = (data) => api.post(`${ENDPOINT}/categories/bulk`, data);

// ==========================
// SUB-CATEGORY API CALLS
// ==========================
export const getSubCategories = (categoryId) => api.get(`${ENDPOINT}/subcategories/${categoryId}`);
export const addSubCategory = (data) => api.post(`${ENDPOINT}/subcategories`, data);
export const deleteSubCategory = (id) => api.delete(`${ENDPOINT}/subcategories/${id}`);
export const addBulkSubCategories = (data) => api.post(`${ENDPOINT}/subcategories/bulk`, data);

// ==========================
// LOCATION API CALLS
// ==========================
export const getLocations = () => api.get(`${ENDPOINT}/locations`);
export const addLocation = (data) => api.post(`${ENDPOINT}/locations`, data);

// ==========================
// PRODUCT API CALLS
// ==========================
export const getProducts = (query = '') => api.get(`${ENDPOINT}/products${query}`);
export const addProduct = (data) => api.post(`${ENDPOINT}/products`, data);
export const addBulkProducts = (data) => api.post(`${ENDPOINT}/products/bulk`, data);
export const updateProduct = (id, data) => api.put(`${ENDPOINT}/products/${id}`, data);
export const deleteProduct = (id) => api.delete(`${ENDPOINT}/products/${id}`);
export const getLowStockCount = () => api.get(`${ENDPOINT}/products/lowstock/count`);
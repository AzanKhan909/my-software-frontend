// src/services/B2BClientService.js
import axios from 'axios';

const API_URL = 'https://localhost:44324/api/B2BClient';

// Helper function to get headers
const getAuthHeaders = () => {
    // Apni app ke mutabiq token aur tenantId ko fetch karein (e.g., localStorage se)
    const token = localStorage.getItem('token'); 
    const tenantId = localStorage.getItem('tenantId'); 

    return {
        headers: {
            'Authorization': token ? `Bearer ${token}` : '',
            // Agar localStorage mein tenantId nahi hai, toh temporary aapke DB wala use kar rahe hain
            'X-Tenant-Id': tenantId || 'F3130C98-A06C-4134-A854-09F415651CFF' 
        }
    };
};

export const getAllClients = async () => {
    const response = await axios.get(API_URL, getAuthHeaders());
    return response.data;
};

export const getClientById = async (id) => {
    const response = await axios.get(`${API_URL}/${id}`, getAuthHeaders());
    return response.data;
};

export const getClientStats = async () => {
    const response = await axios.get(`${API_URL}/stats`, getAuthHeaders());
    return response.data;
};

export const createClient = async (data) => {
    const response = await axios.post(API_URL, data, getAuthHeaders());
    return response.data;
};

export const updateClient = async (id, data) => {
    const response = await axios.put(`${API_URL}/${id}`, data, getAuthHeaders());
    return response.data;
};

export const deleteClient = async (id) => {
    await axios.delete(`${API_URL}/${id}`, getAuthHeaders());
};

export const updateClientStats = async (clientName) => {
    const response = await axios.put(`${API_URL}/update-stats/${encodeURIComponent(clientName)}`, {}, getAuthHeaders());
    return response.data;
};

export const getClientTransactions = async (id) => {
    const response = await axios.get(`${API_URL}/${id}/transactions`, getAuthHeaders());
    return response.data;
};
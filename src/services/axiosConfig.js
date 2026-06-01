// src/services/axiosConfig.js
import axios from 'axios';
import AuthService from './AuthService';

const API_URL = "https://localhost:44324/api";

const api = axios.create({
    baseURL: API_URL
});

api.interceptors.request.use(
    (config) => {
        const user = AuthService.getCurrentUser();

        if (user && user.token) {
            config.headers.Authorization = `Bearer ${user.token}`;
            config.headers['X-Tenant-Id'] = user.tenantId;
        }

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            AuthService.logout();
        }
        return Promise.reject(error);
    }
);

export default api;
// src/services/AuthService.js
import axios from 'axios';

const API_URL = "https://localhost:44324/api/Auth";

class AuthService {
    async login(email, password) {
        try {
            const response = await axios.post(`${API_URL}/login`, { email, password });
            
            const authData = {
                token: response.data.Token || response.data.token,
                tenantId: response.data.TenantId || response.data.tenantId,
                userId: response.data.UserId || response.data.userId,
                fullName: response.data.FullName || response.data.fullName,
                businessName: response.data.BusinessName || response.data.businessName,
                expiresAt: response.data.ExpiresAt || response.data.expiresAt,
                email: response.data.Email || response.data.email
            };
            
            if (authData.token) {
                this.setSession(authData);
            }
            
            return authData;
        } catch (error) {
            throw error; // Let the component handle the error display
        }
    }

    async register(fullName, email, password, businessName, phoneNumber) {
        try {
            const data = { fullName, email, password, businessName, phoneNumber: phoneNumber || "" };
            const response = await axios.post(`${API_URL}/register`, data);
            
            const authData = {
                token: response.data.Token || response.data.token,
                tenantId: response.data.TenantId || response.data.tenantId,
                userId: response.data.UserId || response.data.userId,
                fullName: response.data.FullName || response.data.fullName,
                businessName: response.data.BusinessName || response.data.businessName,
                expiresAt: response.data.ExpiresAt || response.data.expiresAt,
                email: response.data.Email || response.data.email
            };
            
            if (authData.token) {
                this.setSession(authData);
            }
            
            return authData;
        } catch (error) {
            throw error; // Let the component handle the error display
        }
    }

    setSession(authData) {
        localStorage.setItem('token', authData.token);
        localStorage.setItem('tenantId', authData.tenantId);
        localStorage.setItem('userId', authData.userId);
        localStorage.setItem('fullName', authData.fullName);
        localStorage.setItem('businessName', authData.businessName);
        localStorage.setItem('expiresAt', authData.expiresAt);
    }

    logout() {
        localStorage.clear();
        window.location.href = '/';
    }

    getCurrentUser() {
        const token = localStorage.getItem('token');
        if (!token) return null;
        
        return {
            token,
            tenantId: localStorage.getItem('tenantId'),
            userId: localStorage.getItem('userId'),
            fullName: localStorage.getItem('fullName'),
            businessName: localStorage.getItem('businessName')
        };
    }

    isAuthenticated() {
        const token = localStorage.getItem('token');
        const expiresAt = localStorage.getItem('expiresAt');
        
        if (!token || !expiresAt) return false;
        return new Date(expiresAt) > new Date();
    }
}

export default new AuthService();
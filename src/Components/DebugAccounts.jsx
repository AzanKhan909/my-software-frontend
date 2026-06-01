// src/components/DebugAccounts.jsx
import React, { useState, useEffect } from 'react';
import api from '../services/axiosConfig';
import AuthService from '../services/AuthService';

const DebugAccounts = () => {
    const [accounts, setAccounts] = useState([]);
    const [allAccounts, setAllAccounts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [user, setUser] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        const currentUser = AuthService.getCurrentUser();
        setUser(currentUser);
        
        console.log('🔍 Debug: Current User from localStorage:', currentUser);
        
        fetchAccounts();
        fetchAllAccounts();
    }, []);

    const fetchAccounts = async () => {
        try {
            setLoading(true);
            setError(null);
            
            console.log('🔵 Fetching accounts with headers:', {
                token: localStorage.getItem('token')?.substring(0, 20) + '...',
                tenantId: localStorage.getItem('tenantId')
            });
            
            const response = await api.get('/Financials/accounts');
            
            console.log('🟢 Accounts Response:', response.data);
            
            if (response.data.success) {
                setAccounts(response.data.data || []);
            } else {
                setError('API returned success=false');
            }
        } catch (err) {
            console.error('🔴 Error fetching accounts:', err);
            setError(err.response?.data?.message || err.message);
        } finally {
            setLoading(false);
        }
    };

    const fetchAllAccounts = async () => {
        try {
            const response = await api.get('/Financials/accounts/all');
            console.log('🟢 All Accounts (Debug):', response.data);
            setAllAccounts(response.data.accounts || []);
        } catch (err) {
            console.error('Error fetching all accounts:', err);
        }
    };

    const checkToken = () => {
        const token = localStorage.getItem('token');
        if (!token) {
            console.error('No token found!');
            return;
        }
        
        // Decode JWT token to see claims
        try {
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            
            const claims = JSON.parse(jsonPayload);
            console.log('🔐 JWT Claims:', claims);
            console.log('TenantId in JWT:', claims.TenantId);
        } catch (e) {
            console.error('Failed to decode token:', e);
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <h1 className="text-2xl font-bold mb-6">🔍 Debug - Chart of Accounts</h1>
            
            {/* User Info Card */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                <h2 className="font-bold text-blue-900 mb-2">Current User Info:</h2>
                <pre className="text-xs bg-white p-3 rounded overflow-auto">
                    {JSON.stringify(user, null, 2)}
                </pre>
                <button 
                    onClick={checkToken}
                    className="mt-3 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                    Check JWT Token
                </button>
            </div>

            {/* Error Display */}
            {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                    <h2 className="font-bold text-red-900 mb-2">❌ Error:</h2>
                    <p className="text-red-700">{error}</p>
                </div>
            )}

            {/* Current Tenant Accounts */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                <h2 className="font-bold text-green-900 mb-2">
                    📊 Accounts for Current Tenant ({user?.tenantId}):
                </h2>
                <p className="text-green-700 mb-3">Count: {accounts.length}</p>
                {loading ? (
                    <p>Loading...</p>
                ) : accounts.length === 0 ? (
                    <p className="text-red-600">⚠️ No accounts found for this tenant!</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm bg-white rounded border">
                            <thead className="bg-green-100">
                                <tr>
                                    <th className="p-2 text-left">Code</th>
                                    <th className="p-2 text-left">Name</th>
                                    <th className="p-2 text-left">Category</th>
                                    <th className="p-2 text-left">Statement</th>
                                    <th className="p-2 text-right">Debit</th>
                                    <th className="p-2 text-right">Credit</th>
                                    <th className="p-2 text-left">TenantId</th>
                                </tr>
                            </thead>
                            <tbody>
                                {accounts.slice(0, 20).map(acc => (
                                    <tr key={acc.id} className="border-t">
                                        <td className="p-2">{acc.code}</td>
                                        <td className="p-2">{acc.name}</td>
                                        <td className="p-2">{acc.category}</td>
                                        <td className="p-2">{acc.statement}</td>
                                        <td className="p-2 text-right">{acc.debit}</td>
                                        <td className="p-2 text-right">{acc.credit}</td>
                                        <td className="p-2 text-xs font-mono">{acc.tenantId?.substring(0, 8)}...</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* All Accounts (All Tenants) */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h2 className="font-bold text-yellow-900 mb-2">
                    📋 All Accounts (All Tenants) - Debug Only:
                </h2>
                <p className="text-yellow-700 mb-3">Total: {allAccounts.length}</p>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm bg-white rounded border">
                        <thead className="bg-yellow-100">
                            <tr>
                                <th className="p-2 text-left">Code</th>
                                <th className="p-2 text-left">Name</th>
                                <th className="p-2 text-left">Category</th>
                                <th className="p-2 text-left">TenantId</th>
                            </tr>
                        </thead>
                        <tbody>
                            {allAccounts.slice(0, 20).map(acc => (
                                <tr key={acc.id} className="border-t">
                                    <td className="p-2">{acc.code}</td>
                                    <td className="p-2">{acc.name}</td>
                                    <td className="p-2">{acc.category}</td>
                                    <td className="p-2 text-xs font-mono">{acc.tenantId}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="mt-6 flex gap-4">
                <button 
                    onClick={fetchAccounts}
                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                    Refresh Accounts
                </button>
                <button 
                    onClick={fetchAllAccounts}
                    className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600"
                >
                    Refresh All Accounts
                </button>
            </div>
        </div>
    );
};

export default DebugAccounts;
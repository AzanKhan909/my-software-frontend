// src/services/FinancialService.js
import api from './axiosConfig';

const FINANCIALS_ENDPOINT = '/Financials';
const BANK_RECON_ENDPOINT = '/BankReconciliation';
const PURCHASE_ENDPOINT = '/Purchase';
const B2B_PURCHASE_ENDPOINT = '/B2BPurchase';
const POS_SALE_ENDPOINT = '/Sales';
const B2B_SALE_ENDPOINT = '/B2BSaleInvoice';
const BANK_ENDPOINT = '/BankAccounts';
const CASHFLOW_ENDPOINT = '/Cashflow';

// ==========================================
// BANK ACCOUNTS
// ==========================================
export const getBankAccounts = () => api.get(BANK_ENDPOINT);

export const createBankAccount = (bankData) => api.post(BANK_ENDPOINT, bankData);

export const updateBankAccount = (id, bankData) => api.put(`${BANK_ENDPOINT}/${id}`, bankData);

export const deleteBankAccount = (id) => api.delete(`${BANK_ENDPOINT}/${id}`);

// ==========================================
// CHART OF ACCOUNTS & JOURNALS
// ==========================================
export const getAccounts = () => api.get(`${FINANCIALS_ENDPOINT}/accounts`);

export const addAccount = (accountData) => api.post(`${FINANCIALS_ENDPOINT}/accounts`, accountData);

export const updateAccount = (id, accountData) => api.put(`${FINANCIALS_ENDPOINT}/accounts/${id}`, accountData);

export const deleteAccount = (id) => api.delete(`${FINANCIALS_ENDPOINT}/accounts/${id}`);

export const importAccounts = (accountsArray) => api.post(`${FINANCIALS_ENDPOINT}/accounts/import`, { accounts: accountsArray });

export const getTrialBalance = (startDate, endDate) => {
    const params = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return api.get(`${FINANCIALS_ENDPOINT}/reports/trialbalance`, { params });
};

export const getProfitAndLoss = () => api.get(`${FINANCIALS_ENDPOINT}/reports/pnl`);

export const getBalanceSheet = () => api.get(`${FINANCIALS_ENDPOINT}/reports/balancesheet`);

export const getJournals = () => api.get(`${FINANCIALS_ENDPOINT}/journals`);

export const postJournal = (journalData) => api.post(`${FINANCIALS_ENDPOINT}/journals`, journalData);

export const updateJournal = (id, journalData) => api.put(`${FINANCIALS_ENDPOINT}/journals/${id}`, journalData);

export const deleteJournal = (id) => api.delete(`${FINANCIALS_ENDPOINT}/journals/${id}`);

// ==========================================
// BANK RECONCILIATION
// ==========================================
export const getBankReconciliations = (bankAccountId) => api.get(`${BANK_RECON_ENDPOINT}/${bankAccountId}`);

export const downloadBankReconTemplate = () => api.get(`${BANK_RECON_ENDPOINT}/template`, { responseType: 'blob' });

export const uploadBankReconciliationExcel = (bankAccountId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`${BANK_RECON_ENDPOINT}/upload/${bankAccountId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    });
};

export const updateBankReconciliation = (id, data) => api.put(`${BANK_RECON_ENDPOINT}/${id}`, data);

export const deleteBankReconciliation = (id) => api.delete(`${BANK_RECON_ENDPOINT}/${id}`);

export const addBankReconciliation = (data) => api.post(BANK_RECON_ENDPOINT, data);

export const reconcileBankTransaction = (payload) => api.post(`${BANK_RECON_ENDPOINT}/reconcile`, payload);

export const reverseBankReconciliation = (id) => api.post(`${BANK_RECON_ENDPOINT}/reverse/${id}`);

export const reconcileDirectCOA = (payload) => api.post(`${BANK_RECON_ENDPOINT}/reconcile-direct`, payload);

// ==========================================
// BANK MATCH & DRAFTS
// ==========================================
export const getBankMatchDrafts = (bankAccountId) => api.get(`${BANK_RECON_ENDPOINT}/match-drafts/${bankAccountId}`);

export const saveBankMatchDraft = (payload) => api.post(`${BANK_RECON_ENDPOINT}/save-draft`, payload);

export const deleteBankMatchDraft = (id) => api.delete(`${BANK_RECON_ENDPOINT}/delete-draft/${id}`);

export const finalizeBankMatch = (payload) => api.post(`${BANK_RECON_ENDPOINT}/finalize-match`, payload);

// ==========================================
// INVENTORY PURCHASES (For Recon Matching)
// ==========================================
export const getPurchases = () => api.get(PURCHASE_ENDPOINT);

export const getPurchase = (billNo) => api.get(`${PURCHASE_ENDPOINT}/${billNo}`);

export const addPaymentToPurchaseBill = (billNo, paymentData) => api.post(`${PURCHASE_ENDPOINT}/${billNo}/payments`, paymentData);

// ==========================================
// B2B PURCHASES (For Recon Matching)
// ==========================================
export const getB2BPurchases = () => api.get(B2B_PURCHASE_ENDPOINT);

export const getB2BPurchase = (billNo) => api.get(`${B2B_PURCHASE_ENDPOINT}/${billNo}`);

export const addPaymentToB2BPurchaseBill = (billNo, paymentData) => api.post(`${B2B_PURCHASE_ENDPOINT}/${billNo}/payments`, paymentData);

// ==========================================
// POS SALES / INVOICES (For Recon Matching)
// ==========================================
export const getInvoices = () => api.get(POS_SALE_ENDPOINT);

export const getInvoice = (invoiceNo) => api.get(`${POS_SALE_ENDPOINT}/${invoiceNo}`);

export const addPaymentToPOSInvoice = (invoiceNo, paymentData) => api.post(`${POS_SALE_ENDPOINT}/${invoiceNo}/payments`, paymentData);

// ==========================================
// B2B SALES / INVOICES (For Recon Matching)
// ==========================================
export const getAllInvoices = () => api.get(B2B_SALE_ENDPOINT);

export const getB2BInvoiceById = (id) => api.get(`${B2B_SALE_ENDPOINT}/${id}`);

export const addPaymentToB2BInvoice = (invoiceId, paymentData) => api.post(`${B2B_SALE_ENDPOINT}/${invoiceId}/payments`, paymentData);

// ==========================================
// CASHFLOW SNAPSHOTS
// ==========================================
export const getCashflowSnapshot = (bankNominalCode, dateStr) => api.get(`${CASHFLOW_ENDPOINT}/snapshot/${bankNominalCode}/${dateStr}`);

export const saveCashflowSnapshot = (data) => api.post(`${CASHFLOW_ENDPOINT}/snapshot`, data);

export const saveCashflowSnapshotBulk = (payloadArray) => api.post(`${CASHFLOW_ENDPOINT}/snapshot-bulk`, payloadArray);

// ==========================================
// DASHBOARD / SUMMARY STATS
// ==========================================
export const getBankReconciliationStats = (bankAccountId) => api.get(`${BANK_RECON_ENDPOINT}/stats/${bankAccountId}`);

export const getFinancialDashboardSummary = () => api.get(`${FINANCIALS_ENDPOINT}/dashboard/summary`);
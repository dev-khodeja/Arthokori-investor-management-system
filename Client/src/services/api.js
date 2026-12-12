import axios from 'axios';
import toast from 'react-hot-toast';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const API = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('adminToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401) {
      const path = window.location.pathname;
      const isAuthPage = [
        '/adminlogin', '/accountant/login',
        '/admin/forgot-password', '/admin/verify-otp', '/admin/reset-password',
      ].includes(path);
      if (!isAuthPage) {
        const admin = (() => { try { return JSON.parse(localStorage.getItem('admin') || '{}'); } catch { return {}; } })();
        localStorage.removeItem('adminToken');
        localStorage.removeItem('admin');
        window.location.href = admin?.role === 'accountant' ? '/accountant/login' : '/adminlogin';
      }
    } else if (status === 429) {
      const retry = error.response.data?.retryAfter;
      const msg = error.response.data?.message || 'Too many attempts. Please wait and try again.';
      if (retry) {
        toast.error(`${msg} (${retry} seconds)`);
      } else {
        toast.error(msg);
      }
    }
    return Promise.reject(error);
  }
);

export const PublicAPI = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

export const adminLogin          = (creds)              => PublicAPI.post('/adminlogin', creds);
export const accountantLogin     = (creds)              => PublicAPI.post('/accountant/login', creds);
export const adminForgotPassword = (email)              => PublicAPI.post('/admin/forgot-password', { email });
export const adminVerifyOTP      = (email, otp)         => PublicAPI.post('/admin/verify-otp', { email, otp });
export const adminResetPassword  = (token, newPassword) => PublicAPI.post('/admin/reset-password', { token, newPassword });

export const sendContactMessage = (data) => PublicAPI.post('/contact', data);

export const getPaymentSettings    = ()     => API.get('/admin/organization/payment-settings');
export const updatePaymentSettings = (data) => API.put('/admin/organization/payment-settings', data);

export const updateAccountantPermissions = (id, permissions) => API.put(`/admin/accountants/${id}/permissions`, { permissions });

export const getDashboardStats = () => API.get('/admin/stats');
export const getPieChartData   = () => API.get('/admin/stats/pie-chart');

export const getAllUsers         = (params)                 => API.get('/admin/users', { params });
export const getAdminUsers      = (params)                 => API.get('/admin/users', { params });
export const getUserDetails      = (accountNo)              => API.get(`/admin/users/${accountNo}`);
export const getUserTransactions = (accountNo, params)      => API.get(`/admin/users/${accountNo}/transactions`, { params });
export const getUserReport       = (accountNo)              => API.get(`/admin/users/${accountNo}/report`);
export const toggleUserStatus    = (accountNo)              => API.put(`/admin/users/${accountNo}/toggle-status`);
export const deleteUser          = (accountNo, confirmText) => API.delete(`/admin/users/${accountNo}`, { data: { confirmText } });

export const getPendingTransactions = ()       => API.get('/admin/transactions/pending');
export const getAllTransactions      = (params) => API.get('/admin/transactions/all', { params });
export const approveTransaction     = (id)     => API.put(`/admin/transactions/${id}/approve`);
export const rejectTransaction      = (id, reason) => API.put(`/admin/transactions/${id}/reject`, { reason });

export const addProfitLoss        = (data)        => API.post('/admin/profit-loss', data);
export const getProfitLossHistory = ()            => API.get('/admin/profit-loss/history');
export const getMonthlyReport     = (year, month) => API.get('/admin/profit-loss/monthly', { params: { year, month } });

export const getAllExpenses  = (params)      => API.get('/admin/expenses', { params });
export const approveExpense = (id)           => API.put(`/admin/expenses/${id}/approve`);
export const rejectExpense  = (id, reason)   => API.put(`/admin/expenses/${id}/reject`, { reason });

export const sendNotification       = (toAccount, data) => API.post('/admin/notifications/send', { toAccount, ...data });
export const getNotificationHistory = ()               => API.get('/admin/notifications/history');

export const getAdminNotificationInbox = ()   => API.get('/admin/notifications/inbox');
export const markAdminNotifRead        = (id) => API.put(`/admin/notifications/inbox/${id}/read`);
export const markAllAdminNotifRead     = ()   => API.put('/admin/notifications/inbox/read-all');

export const getAdminInbox       = () => API.get('/admin/messages/inbox');
export const getMessageInbox     = () => API.get('/admin/messages/inbox');

export const getAdminConversation = (accountNo) =>
  API.get(`/admin/messages/conversation/${accountNo}`);
export const getConversation = (accountNo) =>
  API.get(`/admin/messages/conversation/${accountNo}`);

export const getAdminUnreadCount = () => API.get('/admin/messages/unread-count');

export const getStaffDirectory = () => API.get('/admin/staff');

export const sendAdminMessage = (formData) =>
  API.post('/admin/messages/send', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  });

export const sendMessage = (accountNo, formData) => {
  if (!formData.get('recipientId')) formData.append('recipientId', accountNo);
  if (!formData.get('recipientType')) formData.append('recipientType', 'user');
  return API.post('/admin/messages/send', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  });
};

export const markConvoRead = (accountNo) =>
  API.put(`/admin/messages/conversation/${accountNo}/read`).catch(() => {});

export const getGroupMessages = () => API.get('/admin/messages/group');

export const sendGroupMessage = (formData) =>
  API.post('/admin/messages/group/send', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  });

export const deleteAdminMessage = (id) => API.delete(`/admin/messages/${id}`);
export const deleteAdminGroupMessage = (id) => API.delete(`/admin/messages/group/${id}`);

export const getAllFeedback  = ()           => API.get('/admin/feedback');
export const replyToFeedback = (id, reply) => API.put(`/admin/feedback/${id}/reply`, { reply });

export const createAccountant       = (data) => API.post('/admin/accountants/create', data);
export const getAccountants         = ()     => API.get('/admin/accountants');
export const toggleAccountantStatus = (id)   => API.put(`/admin/accountants/${id}/toggle-status`);
export const deleteAccountant       = (id)   => API.delete(`/admin/accountants/${id}`);

export const getAdminSettings    = ()     => API.get('/admin/settings');
export const updateAdminSettings = (data) => API.put('/admin/settings', data);

export const getAdminNotes   = ()         => API.get('/admin/notes');
export const createAdminNote = (data)     => API.post('/admin/notes', data);
export const updateAdminNote = (id, data) => API.put(`/admin/notes/${id}`, data);
export const deleteAdminNote = (id)       => API.delete(`/admin/notes/${id}`);

export const getAdminTodos   = ()         => API.get('/admin/todos');
export const createAdminTodo = (data)     => API.post('/admin/todos', data);
export const updateAdminTodo = (id, data) => API.put(`/admin/todos/${id}`, data);
export const deleteAdminTodo = (id)       => API.delete(`/admin/todos/${id}`);

export const getVapidPublicKey       = () => PublicAPI.get('/push/vapid-public-key');
export const getAllPushSubscriptions = () => API.get('/admin/push/subscriptions');

export const getAuditLogs = () => API.get('/admin/audit-logs');

export const ENV = { API_BASE_URL };
export default API;

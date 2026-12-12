import axios from 'axios';
import toast from 'react-hot-toast';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

const API = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401) {
      const path = window.location.pathname;
      const isAuthPage = ['/login', '/signup', '/forgot-password', '/verify-otp', '/reset-password'].includes(path);
      if (!isAuthPage) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('accountNo');
        window.location.href = '/login';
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

const PublicAPI = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

PublicAPI.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status;
    if (status === 429) {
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

export const userSignup          = (data)               => PublicAPI.post('/auth/signup', data);
export const userLogin           = (credentials)        => PublicAPI.post('/auth/login', credentials);
export const forgotPassword      = (email)              => PublicAPI.post('/auth/forgot-password', { email });
export const verifyOTP           = (email, otp)         => PublicAPI.post('/auth/verify-otp', { email, otp });
export const verifyOTPAndLogin   = (email, otp)         => PublicAPI.post('/auth/verify-otp-login', { email, otp });
export const resetPassword       = (token, newPassword) => PublicAPI.post('/auth/reset-password', { token, newPassword });

export const getUserProfile    = ()      => API.get('/auth/profile');
export const updateUserProfile = (data)  => API.put('/user/profile', data);

export const addMoney            = (data)               => API.post('/transactions/add-money', data);
export const donateMoney         = (data)               => API.post('/transactions/donation', data);
export const transferMoney       = (data)               => API.post('/transactions/transfer', data);
export const withdrawMoney       = (data)               => API.post('/transactions/withdraw', data);
export const getUserTransactions = (params)             => API.get('/transactions', { params });

export const uploadPaymentProof = (transactionId, file) => {
  const formData = new FormData();
  formData.append('proof', file);
  return API.post(`/transactions/upload-proof/${transactionId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const submitExpense        = (data)   => API.post('/expenses', data);
export const getUserExpenses      = (params) => API.get('/expenses', { params });
export const getExpenseCategories = ()       => API.get('/expenses/categories');

export const getNotes   = ()          => API.get('/notes');
export const createNote = (data)      => API.post('/notes', data);
export const updateNote = (id, data)  => API.put(`/notes/${id}`, data);
export const deleteNote = (id)        => API.delete(`/notes/${id}`);

export const getTodos   = ()          => API.get('/todos');
export const createTodo = (data)      => API.post('/todos', data);
export const updateTodo = (id, data)  => API.put(`/todos/${id}`, data);
export const deleteTodo = (id)        => API.delete(`/todos/${id}`);

export const getMonthlyPL = (year) => API.get('/profit-loss/monthly', { params: { year } });

export const getUserDashboard = () => API.get('/user/dashboard');

export const getUserNotifications     = ()    => API.get('/notifications');
export const markNotificationRead     = (id)  => API.put(`/notifications/${id}/read`);
export const markAllNotificationsRead = ()    => API.put('/notifications/read-all');

export const submitFeedback  = (data) => API.post('/feedback', data);
export const getUserFeedback = ()     => API.get('/feedback');

export const getUserMessages = () => API.get('/messages/conversation');

export const sendUserMessage = (formData) =>
  API.post('/messages/send', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  });

export const getUserUnreadMessageCount = () => API.get('/messages/unread-count');

export const getUserAdmins = () => API.get('/user/admins');
export const getUserAccountants = () => API.get('/user/accountants');

export const getGroupMessages = () => API.get('/messages/group');

export const sendGroupMessage = (formData) =>
  API.post('/messages/group/send', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  });

export const deleteUserMessage = (id) => API.delete(`/messages/${id}`);
export const deleteUserGroupMessage = (id) => API.delete(`/messages/group/${id}`);

export const getVapidPublicKey      = ()             => API.get('/push/vapid-public-key');
export const savePushSubscription   = (subscription) => API.post('/push/subscribe', { subscription });
export const removePushSubscription = ()             => API.post('/push/unsubscribe');

export const ENV = {
  API_BASE_URL,
  VAPID_PUBLIC_KEY,
  IS_PRODUCTION: import.meta.env.PROD,
  IS_DEVELOPMENT: import.meta.env.DEV,
};

export default API;

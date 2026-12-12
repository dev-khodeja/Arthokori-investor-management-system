import React, { createContext, useState, useContext, useEffect } from 'react';
import { adminLogin, accountantLogin } from '../services/api';
import { initSocket, disconnectSocket } from '../utils/socket';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider = ({ children }) => {
  const [admin,   setAdmin]   = useState(null);
  const [loading, setLoading] = useState(true);

  const handleSessionExpired = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('admin');
    setAdmin(null);
    toast.error('Your session has expired. Please log in again.');
  };

  useEffect(() => {
    try {
      const token  = localStorage.getItem('adminToken');
      const stored = localStorage.getItem('admin');
      if (token && stored && stored !== 'undefined') {
        const parsed = JSON.parse(stored);
        setAdmin(parsed);
        initSocket(token, handleSessionExpired);
      } else {
        localStorage.removeItem('adminToken');
        localStorage.removeItem('admin');
      }
    } catch {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('admin');
    } finally {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    try {
      const res = await adminLogin({ email, password });
      if (res.data?.success) {
        const { token, ...adminData } = res.data.data;
        localStorage.setItem('adminToken', token);
        localStorage.setItem('admin', JSON.stringify(adminData));
        setAdmin(adminData);
        initSocket(token, handleSessionExpired);
        return { success: true, data: adminData, name: adminData.name };
      }
      const message = res.data?.message || 'Login failed';
      toast.error(message);
      return { success: false, message };
    } catch (error) {
      const message = error.response?.data?.message || 'Login failed';
      toast.error(message);
      return { success: false, message };
    }
  };

  const loginAccountant = async (email, password) => {
    try {
      const res = await accountantLogin({ email, password });
      if (res.data?.success) {
        const { token, ...adminData } = res.data.data;
        localStorage.setItem('adminToken', token);
        localStorage.setItem('admin', JSON.stringify(adminData));
        setAdmin(adminData);
        initSocket(token, handleSessionExpired);
        return { success: true, data: adminData, name: adminData.name };
      }
      const message = res.data?.message || 'Login failed';
      toast.error(message);
      return { success: false, message };
    } catch (error) {
      const message = error.response?.data?.message || 'Login failed';
      toast.error(message);
      return { success: false, message };
    }
  };

  const logout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('admin');
    setAdmin(null);
    disconnectSocket();
    toast.success('Logged out successfully');
  };

  const value = {
    admin,
    login,
    loginAccountant,
    logout,
    loading,
    isAuthenticated:  !!admin,
    isAdmin:          admin?.role === 'admin',
    isAccountant:     admin?.role === 'accountant',
    token:            localStorage.getItem('adminToken'),
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gold-600" />
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;

import { createBrowserRouter, Navigate } from 'react-router-dom';
import MainLayout from './Layout/MainLayout';
import Index from './Pages/Index';
import Login from './Pages/Login';
import Signup from './Pages/Signup';
import UserDashboard from './Pages/UserDashboard';
import AdminLogin from './Pages/AdminLogin';
import AdminDashboard from './Pages/AdminDashboard';
import AccountantDashboard from './Pages/AccountantDashboard';
import AccountantLogin from './Pages/AccountantLogin';
import ForgotPassword from './Pages/ForgotPassword';
import VerifyOTP from './Pages/VerifyOTP';
import ResetPassword from './Pages/ResetPassword';
import Settings from './Pages/Settings';
import AdminForgotPassword from './Pages/AdminForgotPassword';
import AdminVerifyOTP from './Pages/AdminVerifyOTP';
import AdminResetPassword from './Pages/AdminResetPassword';

const readStaffRole = () => {
  if (!localStorage.getItem('adminToken')) return null;
  try { return JSON.parse(localStorage.getItem('admin') || 'null')?.role || null; }
  catch { return null; }
};

function AdminRoute({ children }) {
  const role = readStaffRole();
  if (role === 'admin') return children;
  if (role === 'accountant') return <Navigate to="/accountant/dashboard" replace />;
  return <Navigate to="/adminlogin" replace />;
}

function AccountantRoute({ children }) {
  const role = readStaffRole();
  if (role === 'accountant') return children;
  if (role === 'admin') return <Navigate to="/admindashboard" replace />;
  return <Navigate to="/accountant/login" replace />;
}

function UserRoute({ children }) {
  if (!localStorage.getItem('token')) return <Navigate to="/login" replace />;
  return children;
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true,                    element: <Index /> },
      { path: 'login',                  element: <Login /> },
      { path: 'signup',                 element: <Signup /> },
      { path: 'forgot-password',        element: <ForgotPassword /> },
      { path: 'verify-otp',             element: <VerifyOTP /> },
      { path: 'reset-password',         element: <ResetPassword /> },
      { path: 'settings',               element: <UserRoute><Settings /></UserRoute> },
      { path: 'dashboard',              element: <UserRoute><UserDashboard /></UserRoute> },

      { path: 'adminlogin',             element: <AdminLogin /> },
      { path: 'admindashboard',         element: <AdminRoute><AdminDashboard /></AdminRoute> },
      { path: 'admin/forgot-password',  element: <AdminForgotPassword /> },
      { path: 'admin/verify-otp',       element: <AdminVerifyOTP /> },
      { path: 'admin/reset-password',   element: <AdminResetPassword /> },

      { path: 'accountant/login',       element: <AccountantLogin /> },
      { path: 'accountant/dashboard',   element: <AccountantRoute><AccountantDashboard /></AccountantRoute> },
      { path: 'accountant',             element: <Navigate to="/accountant/login" replace /> },
      { path: 'admin',                  element: <Navigate to="/adminlogin" replace /> },
      { path: '*',                      element: <Navigate to="/" replace /> },

    ],
  },
]);

export default router;
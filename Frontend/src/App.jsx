import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { ThemeProvider, useThemeMode } from './context/ThemeContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import { AuthProvider, useAuth } from './context/AuthContext';

import Navbar from './components/common/Navbar';
import Home from './components/common/Home';
import Login from './components/common/Login';
import Register from './components/common/Register';
import VerifyEmail from './components/common/VerifyEmail';
import ResetPassword from './components/common/ResetPassword';
import Settings from './components/common/Settings';
import Notification from './components/common/Notification';
import ProtectedRoute from './components/common/ProtectedRoute';

import UserHome from './components/user/UserHome';
import DoctorList from './components/user/DoctorList';
import UserAppointments from './components/user/UserAppointments';

import DoctorHome from './components/doctor/DoctorHome';
import DoctorAppointments from './components/doctor/DoctorAppointments';

import AdminHome from './components/admin/AdminHome';
import AdminDoctors from './components/admin/AdminDoctors';
import AdminUsers from './components/admin/AdminUsers';
import AdminAppointments from './components/admin/AdminAppointments';
import AuditLogs from './components/admin/AuditLogs';

const PreferencesSync = () => {
  const { user } = useAuth();
  const { setLang } = useLanguage();
  const { setTheme } = useThemeMode();
  const { applyUserPreferences } = usePreferences();

  useEffect(() => {
    if (user?.preferences) {
      if (user.preferences.language === 'en' || user.preferences.language === 'id') {
        setLang(user.preferences.language);
      }
      if (user.preferences.theme === 'dark' || user.preferences.theme === 'light') {
        setTheme(user.preferences.theme);
      }
      applyUserPreferences(user.preferences);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  return null;
};

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <PreferencesProvider>
          <AuthProvider>
            <PreferencesSync />
            <BrowserRouter>
              <div className="min-vh-100 d-flex flex-column">
                <Navbar />
                <main className="flex-grow-1">
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/verify-email" element={<VerifyEmail />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/settings" element={<Settings />} />

                    {/* Shared Authenticated Route */}
                    <Route
                      path="/notifications"
                      element={
                        <ProtectedRoute>
                          <Notification />
                        </ProtectedRoute>
                      }
                    />

                    {/* Patient Routes */}
                    <Route
                      path="/user/home"
                      element={
                        <ProtectedRoute allowedRoles={['user']}>
                          <UserHome />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/user/doctors"
                      element={
                        <ProtectedRoute allowedRoles={['user']}>
                          <DoctorList />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/user/appointments"
                      element={
                        <ProtectedRoute allowedRoles={['user']}>
                          <UserAppointments />
                        </ProtectedRoute>
                      }
                    />

                    {/* Doctor Routes */}
                    <Route
                      path="/doctor/home"
                      element={
                        <ProtectedRoute allowedRoles={['doctor']}>
                          <DoctorHome />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/doctor/appointments"
                      element={
                        <ProtectedRoute allowedRoles={['doctor']}>
                          <DoctorAppointments />
                        </ProtectedRoute>
                      }
                    />

                    {/* Admin Routes */}
                    <Route
                      path="/admin/home"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminHome />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/doctors"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminDoctors />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/users"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminUsers />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/appointments"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminAppointments />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/audit-logs"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AuditLogs />
                        </ProtectedRoute>
                      }
                    />

                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>
              </div>
            </BrowserRouter>
          </AuthProvider>
        </PreferencesProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;

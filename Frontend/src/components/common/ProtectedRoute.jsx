import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const token = localStorage.getItem('medconqi_token');

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-info" role="status" />
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const currentRole =
      user.type === 'admin' ? 'admin' : user.isdoctor ? 'doctor' : 'user';
    if (!allowedRoles.includes(currentRole)) {
      if (currentRole === 'admin') return <Navigate to="/admin/home" replace />;
      if (currentRole === 'doctor') return <Navigate to="/doctor/home" replace />;
      return <Navigate to="/user/home" replace />;
    }
  }

  return children;
};

export default ProtectedRoute;

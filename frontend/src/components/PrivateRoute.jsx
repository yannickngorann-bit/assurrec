import React from 'react';
import { Navigate } from 'react-router-dom';

const PrivateRoute = ({ children }) => {
  const token =
    (typeof window !== 'undefined' && (localStorage.getItem('token') || sessionStorage.getItem('token')))
    || null;
  return token ? children : <Navigate to="/login" replace />;
};

export default PrivateRoute;

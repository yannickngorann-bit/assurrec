import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import PrivateRoute from './components/PrivateRoute';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-100">
        <main>
          <Routes>
            {/* Redirection racine vers login */}
            <Route path="/" element={<Navigate to="/login" replace />} />
            
            {/* Page de login publique */}
            <Route path="/login" element={<LoginPage />} />
            
            {/* Dashboard protégé et ses sous-routes */}
            <Route
              path="/dashboard/*"
              element={
                <PrivateRoute>
                  <DashboardPage />
                </PrivateRoute>
              }
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
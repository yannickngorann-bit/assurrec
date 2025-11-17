import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import api from '../services/api';

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // Redirection si déjà connecté
  const token = localStorage.getItem('token');
  if (token) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Récupérer le nombre de tentatives et la date du dernier essai
    const attempts = parseInt(localStorage.getItem('loginAttempts') || '0');
    const lastAttemptTime = parseInt(localStorage.getItem('lastAttemptTime') || '0');
    const now = Date.now();

    // Réinitialiser les tentatives si 30 minutes se sont écoulées
    if (now - lastAttemptTime > 30 * 60 * 1000) {
      localStorage.setItem('loginAttempts', '0');
      localStorage.setItem('lastAttemptTime', '0');
    }
    // Vérifier si l'utilisateur a dépassé 5 tentatives
    else if (attempts >= 5) {
      const minutesLeft = Math.ceil((30 - ((now - lastAttemptTime) / 1000 / 60)));
      setError(`Trop de tentatives. Veuillez réessayer dans ${minutesLeft} minutes.`);
      setLoading(false);
      return;
    }

    try {
      const response = await api.post('/auth/login', { username, password });
      
      // Réinitialiser les tentatives en cas de succès
      localStorage.setItem('loginAttempts', '0');
      localStorage.setItem('lastAttemptTime', '0');
      
      // Stocker le token et le rôle selon l'option "Se souvenir de moi"
      if (rememberMe) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('role', response.data.role);
      } else {
        sessionStorage.setItem('token', response.data.token);
        sessionStorage.setItem('role', response.data.role);
      }

      if (response.data.role === 'admin') {
        navigate('/dashboard');
      } else {
        navigate('/encaissements');
      }
    } catch (error) {
      // Incrémenter le compteur de tentatives
      const newAttempts = attempts + 1;
      localStorage.setItem('loginAttempts', newAttempts.toString());
      localStorage.setItem('lastAttemptTime', now.toString());

      let message = 'Une erreur est survenue';
      
      if (error.response) {
        switch (error.response.status) {
          case 401:
            message = `Identifiants incorrects (${5 - newAttempts} tentatives restantes)`;
            break;
          case 403:
            message = 'Accès refusé';
            break;
          case 404:
            message = 'Utilisateur non trouvé';
            break;
          case 500:
            message = 'Erreur serveur, veuillez réessayer plus tard';
            break;
          default:
            message = error.response.data?.message || 'Erreur de connexion';
        }
      }
      
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            AssurRec
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Connectez-vous à votre compte
          </p>
        </div>
        
        <form onSubmit={handleLogin} className="mt-8 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
              <span className="block sm:inline">{error}</span>
            </div>
          )}
          
          <div className="rounded-md shadow-sm -space-y-px">
            <div>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
                placeholder="Nom d'utilisateur"
                disabled={loading}
              />
            </div>
            <div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
                placeholder="Mot de passe"
                disabled={loading}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">
                Se souvenir de moi
              </label>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className={`group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white ${
                loading 
                  ? 'bg-blue-400 cursor-not-allowed' 
                  : 'bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500'
              }`}
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Connexion en cours...
                </>
              ) : (
                'Se connecter'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
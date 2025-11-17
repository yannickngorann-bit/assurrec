import React from 'react';
import { NavLink, Routes, Route, Navigate, useNavigate } from 'react-router-dom';

// Pages internes (lazy simple placeholders)
const DashboardHome = () => (
  <div className="bg-white shadow rounded-lg p-6">
    <h1 className="text-2xl font-bold mb-2">Bienvenue sur AssurRec</h1>
    <p className="text-gray-600">Votre application pour la gestion du recouvrement.</p>
  </div>
);

import SocietesPage from './SocietesPage';
import FacturesPage from './FacturesPage';
import PaiementsPage from './PaiementsPage';
import AlertesImpayesPage from './AlertesImpayesPage';
import EtatCotisationPage from './EtatCotisationPage';
import ReportingPage from './ReportingPage';
import IndividuelPage from './IndividuelPage';
import SuiviPaiementsIndividuelsPage from './FeuillePaiementsIndividuelsPage';
import UserManagementPage from './UserManagementPage';

const linkBase = "text-sm block px-3 py-2 rounded hover:bg-gray-700 hover:text-white";
const linkActive = "bg-gray-900 text-white";
const linkInactive = "text-gray-200";

const DashboardPage = () => {
  const navigate = useNavigate();
  // Récupération du rôle (priorité localStorage puis sessionStorage)
  let role = '';
  try {
    role = (localStorage.getItem('role') || sessionStorage.getItem('role') || '').toUpperCase();
  } catch {}
  const logout = () => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('role');
    } catch {}
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-64 bg-gray-800 text-gray-200 flex-shrink-0 no-print">
        <div className="px-4 py-5 border-b border-gray-700">
          <h2 className="text-lg font-bold">AssurRec</h2>
          <p className="text-xs text-gray-400">Gestion du recouvrement</p>
        </div>
        <nav className="p-3 space-y-1">
          <NavLink end to="/dashboard" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Accueil</NavLink>
          <NavLink to="/dashboard/factures" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Factures</NavLink>
          <NavLink to="/dashboard/paiements" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Paiements</NavLink>
          <NavLink to="/dashboard/alertes" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Alertes impayés</NavLink>
          <NavLink to="/dashboard/individuel" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Individuel</NavLink>
          {/* Page paiements individuel fusionnée dans Paiements. L'ancien lien est retiré. */}
          <NavLink to="/dashboard/feuille_paiements_individuels" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Suivi paiement indiv.</NavLink>
          <NavLink to="/dashboard/societes" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Société</NavLink>
          <NavLink to="/dashboard/etat_cotisation" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Etat de cotisation</NavLink>
          <NavLink to="/dashboard/reporting" className={({isActive}) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>Reporting</NavLink>
          {/* Gestion utilisateurs (ADMIN) */}
          <NavLink
            to="/dashboard/users"
            className={({isActive}) => {
              const base = `${linkBase} ${isActive ? linkActive : linkInactive}`;
              return role === 'ADMIN' ? base : base + ' opacity-50 pointer-events-none cursor-not-allowed';
            }}
          >Gestion users</NavLink>
        </nav>
      </aside>

      {/* Main area */}
      <div className="flex-1 min-w-0 bg-gray-100">
        <header className="bg-white shadow no-print">
          <div className="w-full mx-auto py-4 px-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">Tableau de bord</h1>
              {role && (
                <span className="inline-flex items-center text-xs font-medium px-2 py-1 rounded bg-blue-100 text-blue-700 border border-blue-200">
                  Rôle: {role}
                </span>
              )}
            </div>
            <button onClick={logout} className="text-sm bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700">Se déconnecter</button>
          </div>
        </header>
        <main className="w-full p-4">
          <Routes>
            <Route index element={<DashboardHome/>} />
            <Route path="factures" element={<FacturesPage/>} />
            <Route path="individuel" element={<IndividuelPage/>} />
            <Route path="paiements" element={<PaiementsPage/>} />
            <Route path="alertes" element={<AlertesImpayesPage/>} />
            {/* Ancienne route redirigée vers la page unique de paiements */}
            <Route path="paiements_individuel" element={<Navigate to="/dashboard/paiements" replace />} />
            <Route path="feuille_paiements_individuels" element={<SuiviPaiementsIndividuelsPage/>} />
            <Route path="societes" element={<SocietesPage/>} />
            <Route path="etat_cotisation" element={<EtatCotisationPage/>} />
            <Route path="reporting" element={<ReportingPage/>} />
            <Route path="users" element={<UserManagementPage/>} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export default DashboardPage;
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

// Page obsolète: la saisie des paiements individuels est désormais intégrée à la page "Paiements".
export default function PaiementIndividuelPage() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate('/dashboard/paiements', { replace: true });
  }, [navigate]);
  return (
    <div className="p-8 text-center">
      <h2 className="text-xl font-semibold mb-2">Cette page a été fusionnée</h2>
      <p className="text-gray-600 mb-4">Vous allez être redirigé vers la page unique de saisie des paiements.</p>
      <button
        onClick={() => navigate('/dashboard/paiements', { replace: true })}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
      >Aller à la page Paiements</button>
    </div>
  );
}

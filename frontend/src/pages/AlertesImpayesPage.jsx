import React, { useEffect, useState, useMemo } from 'react';
import api from '../services/api';

export default function AlertesImpayesPage() {
  const [alertes, setAlertes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [statut, setStatut] = useState('OPEN');
  const [niveau, setNiveau] = useState('');
  const [societeId, setSocieteId] = useState('');
  const [typeSociete, setTypeSociete] = useState('');
  const [societes, setSocietes] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [historique, setHistorique] = useState({});
  const [showRelanceModal, setShowRelanceModal] = useState(false);
  const [relanceAlerteId, setRelanceAlerteId] = useState(null);
  const [relanceComment, setRelanceComment] = useState('');
  const role = (typeof window !== 'undefined' && (localStorage.getItem('role') || sessionStorage.getItem('role'))) || '';

  // Types uniques des sociétés
  const typesSocietes = useMemo(() => {
    const types = [...new Set(societes.map(s => s.type).filter(Boolean))];
    return types.sort();
  }, [societes]);

  const fetchSocietes = async () => {
    try {
      const r = await api.get('/societes');
      setSocietes(r.data || []);
    } catch (e) {}
  };

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const params = {};
      if (statut) params.statut = statut;
      if (niveau) params.niveau = niveau;
      if (societeId && societeId !== '') params.societe_id = societeId;
      if (typeSociete && typeSociete !== '') params.type_societe = typeSociete;
      console.log('[ALERTES] Chargement avec params:', params);
      const r = await api.get('/alertes_impayes', { params });
      setAlertes(r.data || []);
    } catch (e) {
      setError(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  };

  const generate = async () => {
    try {
      await api.post('/alertes_impayes/generate');
      await load();
    } catch (e) {
      setError(e?.response?.data?.message || e.message);
    }
  };

  const ack = async (id) => {
    try { await api.post(`/alertes_impayes/${id}/ack`); await load(); } catch (e) { setError(e?.response?.data?.message || e.message); }
  };

  const toggleHistorique = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      if (!historique[id]) {
        try {
          const r = await api.get(`/alertes_impayes/${id}/relances`);
          setHistorique(prev => ({ ...prev, [id]: r.data || [] }));
        } catch (e) {
          setError(e?.response?.data?.message || e.message);
        }
      }
    }
  };

  const openRelanceModal = (id) => {
    setRelanceAlerteId(id);
    setRelanceComment('');
    setShowRelanceModal(true);
  };

  const submitRelance = async () => {
    if (!relanceAlerteId) return;
    try {
      await api.post(`/alertes_impayes/${relanceAlerteId}/relance`, { commentaire: relanceComment });
      setShowRelanceModal(false);
      setRelanceComment('');
      // Recharger l'historique
      const r = await api.get(`/alertes_impayes/${relanceAlerteId}/relances`);
      setHistorique(prev => ({ ...prev, [relanceAlerteId]: r.data || [] }));
      await load();
    } catch (e) {
      setError(e?.response?.data?.message || e.message);
    }
  };

  useEffect(() => { fetchSocietes(); }, []);
  useEffect(() => { load(); }, [statut, niveau, societeId, typeSociete]);

  const niveaux = ['INFO','WARNING','CRITICAL'];

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">Alertes d'impayés</h1>
        <div className="flex gap-2">
          <button onClick={load} className="px-3 py-2 bg-gray-100 rounded">Rafraîchir</button>
          <button onClick={generate} className="px-3 py-2 bg-blue-600 text-white rounded">Générer maintenant</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <select value={statut} onChange={e=>setStatut(e.target.value)} className="border rounded px-2 py-1">
          <option value="OPEN">Ouvertes</option>
          <option value="ACK">Accusées (ACK)</option>
          <option value="RESOLVED">Résolues</option>
        </select>
        <select value={niveau} onChange={e=>setNiveau(e.target.value)} className="border rounded px-2 py-1">
          <option value="">Tous niveaux</option>
          {niveaux.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <select value={typeSociete} onChange={e=>setTypeSociete(e.target.value)} className="border rounded px-2 py-1 min-w-[160px]">
          <option value="">Tous types</option>
          {typesSocietes.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={societeId} onChange={e=>setSocieteId(e.target.value)} className="border rounded px-2 py-1 min-w-[220px]">
          <option value="">Toutes sociétés</option>
          {societes.filter(s => !typeSociete || s.type === typeSociete).map(s => <option key={s.id} value={s.id}>{s.nom}</option>)}
        </select>
      </div>

      {error && <div className="mb-3 text-red-600">{error}</div>}
      {loading ? <div>Chargement…</div> : (
        <div className="overflow-x-auto">
          <table className="min-w-full border">
            <thead>
              <tr className="bg-gray-50">
                <th className="p-2 text-left">Société</th>
                <th className="p-2 text-left">Facture</th>
                <th className="p-2 text-right">Montant dû</th>
                <th className="p-2 text-left">Échéance</th>
                <th className="p-2 text-left">Retard</th>
                <th className="p-2 text-left">Niveau</th>
                <th className="p-2 text-left">Statut</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(alertes||[]).map(a => (
                <React.Fragment key={a.id}>
                  <tr className="border-t">
                    <td className="p-2">{a.societe_nom || a.societe_id}</td>
                    <td className="p-2">#{a.facture_id}</td>
                    <td className="p-2 text-right">{Number(a.montant_du).toLocaleString('fr-FR', { style: 'currency', currency: 'XOF' })}</td>
                    <td className="p-2">{a.due_date ? new Date(a.due_date).toLocaleDateString() : '-'}</td>
                    <td className="p-2">{a.days_overdue} j</td>
                    <td className="p-2">
                      <span className={
                        a.niveau === 'CRITICAL' ? 'text-red-600 font-semibold' :
                        a.niveau === 'WARNING' ? 'text-orange-600 font-semibold' :
                        'text-gray-700'
                      }>{a.niveau}</span>
                    </td>
                    <td className="p-2">{a.statut}</td>
                    <td className="p-2">
                      <div className="flex gap-2">
                        {a.statut === 'OPEN' && (<button onClick={()=>ack(a.id)} className="px-2 py-1 bg-gray-100 rounded text-sm">ACK</button>)}
                        <button onClick={()=>openRelanceModal(a.id)} className="px-2 py-1 bg-blue-600 text-white rounded text-sm">Relancer</button>
                        <button onClick={()=>toggleHistorique(a.id)} className="px-2 py-1 bg-gray-200 rounded text-sm">
                          {expandedId === a.id ? '▲' : '▼'} Historique
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expandedId === a.id && (
                    <tr className="border-t bg-gray-50">
                      <td colSpan={8} className="p-3">
                        <div className="text-sm">
                          <h4 className="font-semibold mb-2">Historique des relances :</h4>
                          {(historique[a.id] || []).length === 0 ? (
                            <p className="text-gray-500">Aucune relance enregistrée</p>
                          ) : (
                            <ul className="space-y-2">
                              {(historique[a.id] || []).map(h => (
                                <li key={h.id} className="border-l-2 border-blue-500 pl-3">
                                  <div className="flex items-center gap-2 text-xs text-gray-600">
                                    <span className="font-medium">{h.user_nom || `User #${h.user_id}`}</span>
                                    <span>•</span>
                                    <span>{new Date(h.date_relance).toLocaleString()}</span>
                                  </div>
                                  {h.commentaire && <p className="mt-1 text-gray-700">{h.commentaire}</p>}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {(!alertes || alertes.length === 0) && (
                <tr><td className="p-4 text-center text-gray-500" colSpan={8}>Aucune alerte</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Relance */}
      {showRelanceModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Enregistrer une relance</h3>
            <textarea
              value={relanceComment}
              onChange={e=>setRelanceComment(e.target.value)}
              placeholder="Commentaire (optionnel)"
              className="w-full border rounded p-2 mb-4"
              rows={4}
            />
            <div className="flex gap-2 justify-end">
              <button onClick={()=>setShowRelanceModal(false)} className="px-4 py-2 bg-gray-200 rounded">Annuler</button>
              <button onClick={submitRelance} className="px-4 py-2 bg-blue-600 text-white rounded">Enregistrer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

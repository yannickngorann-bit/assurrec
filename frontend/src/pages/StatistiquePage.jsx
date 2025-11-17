import React, { useEffect, useState, useMemo } from 'react';
import api from '../services/api';

export default function StatistiquePage() {
  const [loading, setLoading] = useState(true);
  const [factures, setFactures] = useState([]);
  const [paiements, setPaiements] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [fRes, pRes, sRes] = await Promise.all([
          api.get('/factures'),
          api.get('/paiements'),
          api.get('/societes'),
        ]);
        setFactures(fRes.data || []);
        setPaiements(pRes.data || []);
        setSocietes(sRes.data || []);
      } catch (e) {
        console.error('Erreur chargement statistiques:', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const typeBySociete = useMemo(() => {
    const map = new Map();
    societes.forEach(s => map.set(parseInt(s.id), s.type || ''));
    return map;
  }, [societes]);

  const years = useMemo(() => {
    const setYears = new Set();
    factures.forEach(f => { if (f.date_facture) setYears.add(new Date(f.date_facture).getFullYear()); });
    if (!setYears.size) setYears.add(new Date().getFullYear());
    return Array.from(setYears).sort((a,b) => b - a);
  }, [factures]);

  const statsParType = useMemo(() => {
    const agg = new Map();
    factures.forEach(f => {
      if (!f.date_facture) return;
      const d = new Date(f.date_facture);
      if (d.getFullYear() !== selectedYear) return;
      const sid = parseInt(f.societe_id);
      const type = typeBySociete.get(sid) || '';
      if (!agg.has(type)) agg.set(type, { totalFactures: 0, totalPayes: 0 });
      const entry = agg.get(type);
      entry.totalFactures += parseFloat(f.montant || 0) || 0;
    });
    paiements.forEach(p => {
      const facture = factures.find(f => f.id === p.facture_id);
      if (!facture || !facture.date_facture) return;
      const d = new Date(facture.date_facture);
      if (d.getFullYear() !== selectedYear) return;
      const sid = parseInt(facture.societe_id);
      const type = typeBySociete.get(sid) || '';
      if (!agg.has(type)) agg.set(type, { totalFactures: 0, totalPayes: 0 });
      const entry = agg.get(type);
      entry.totalPayes += parseFloat(p.montant_paye || 0) || 0;
    });
    return Array.from(agg.entries()).map(([type, vals]) => {
      const taux = vals.totalFactures > 0 ? (vals.totalPayes / vals.totalFactures) * 100 : 0;
      return { type: type || '(Sans type)', totalFactures: vals.totalFactures, totalPayes: vals.totalPayes, taux };
    }).sort((a,b) => b.taux - a.taux);
  }, [factures, paiements, typeBySociete, selectedYear]);

  const formatMontant = (n) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);
  const formatPct = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';

  return (
    <div className="space-y-6">
      <div className="bg-white shadow rounded-lg p-6">
        <h1 className="text-xl font-bold mb-2">Statistiques de recouvrement</h1>
        <p className="text-gray-600">Taux de recouvrement = Total payé / Total factures</p>
        <div className="mt-4 flex items-center gap-3">
          <label className="text-sm text-gray-600" htmlFor="yearSelect">Année:</label>
          <select id="yearSelect" value={selectedYear} onChange={e => setSelectedYear(parseInt(e.target.value))} className="border rounded px-2 py-1 text-sm">
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>
      <div className="bg-white shadow rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-3">Taux par TYPE – {selectedYear}</h2>
        {loading ? (
          <div className="text-gray-500 py-8 text-center">Chargement…</div>
        ) : statsParType.length === 0 ? (
          <div className="text-gray-500 py-8 text-center">Aucune donnée disponible pour l'année {selectedYear}.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total factures</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total payé</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Taux recouvrement</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {statsParType.map(r => (
                  <tr key={r.type} className="hover:bg-gray-50">
                    <td className="px-3 py-2 font-medium" title={r.type}>{r.type}</td>
                    <td className="px-3 py-2 text-right">{formatMontant(r.totalFactures)} FCFA</td>
                    <td className="px-3 py-2 text-right text-green-700">{formatMontant(r.totalPayes)} FCFA</td>
                    <td className={`px-3 py-2 text-right font-semibold ${r.taux >= 90 ? 'text-green-600' : r.taux >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>{formatPct(r.taux)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50">
                <tr>
                  <td className="px-3 py-2 font-semibold">Totaux cumulés</td>
                  <td className="px-3 py-2 text-right font-semibold">{formatMontant(statsParType.reduce((a,b)=>a+b.totalFactures,0))} FCFA</td>
                  <td className="px-3 py-2 text-right font-semibold text-green-700">{formatMontant(statsParType.reduce((a,b)=>a+b.totalPayes,0))} FCFA</td>
                  <td className="px-3 py-2 text-right font-bold">
                    {(() => {
                      const tf = statsParType.reduce((a,b)=>a+b.totalFactures,0);
                      const tp = statsParType.reduce((a,b)=>a+b.totalPayes,0);
                      const tauxGlobal = tf>0 ? (tp/tf)*100 : 0;
                      return formatPct(tauxGlobal);
                    })()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

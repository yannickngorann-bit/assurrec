import React, { useEffect, useState, useMemo } from 'react';
import api from '../services/api';
import { Bar, Line, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Tooltip, Legend);

export default function ReportingPage() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [annual, setAnnual] = useState(null);
  const [monthlySeries, setMonthlySeries] = useState([]);
  const [selectedMonthData, setSelectedMonthData] = useState(null);
  const [typesPaiement, setTypesPaiement] = useState(null);
  const [paiementsParSemaine, setPaiementsParSemaine] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadData = async (y = year, m = month) => {
    setLoading(true); setError('');
    try {
      const [annualRes, moisRes, mensuelRes, typesRes, semaineRes] = await Promise.all([
        api.get(`/reporting/recouvrement/annuel?year=${y}`),
        api.get(`/reporting/recouvrement/mois?year=${y}`),
        api.get(`/reporting/recouvrement/mensuel?year=${y}&month=${m}`),
        api.get(`/reporting/paiements/par-type?year=${y}`),
        api.get(`/reporting/paiements/par-semaine?year=${y}&month=${m}`)
      ]);
      setAnnual(annualRes.data);
      setMonthlySeries(moisRes.data.months || []);
      setSelectedMonthData(mensuelRes.data);
      setTypesPaiement(typesRes.data);
      setPaiementsParSemaine(semaineRes.data);
    } catch (e) {
      const msg = e.response?.data?.message || 'Erreur chargement reporting';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); /* eslint-disable-next-line */ }, []);
  useEffect(() => { loadData(year, month); /* eslint-disable-next-line */ }, [year, month]);

  const monthLabels = useMemo(() => ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Aoû','Sep','Oct','Nov','Déc'], []);

  const barData = useMemo(() => ({
    labels: monthLabels,
    datasets: [
      {
        label: 'Factures',
        data: monthlySeries.map(m => Math.round(m.factures)),
        backgroundColor: 'rgba(99, 102, 241, 0.6)',
      },
      {
        label: 'Paiements',
        data: monthlySeries.map(m => Math.round(m.paiements)),
        backgroundColor: 'rgba(16, 185, 129, 0.6)',
      },
    ]
  }), [monthlySeries, monthLabels]);

  const lineData = useMemo(() => ({
    labels: monthLabels,
    datasets: [
      {
        label: 'Taux recouvrement %',
        data: monthlySeries.map(m => parseFloat(m.taux.toFixed(2))),
        borderColor: 'rgba(234,88,12,0.9)',
        backgroundColor: 'rgba(234,88,12,0.3)',
        tension: 0.25,
        yAxisID: 'y',
      }
    ]
  }), [monthlySeries, monthLabels]);

  const pieData = useMemo(() => {
    if (!typesPaiement || !typesPaiement.types) return null;
    
    const colors = [
      'rgba(99, 102, 241, 0.8)',   // Indigo
      'rgba(16, 185, 129, 0.8)',   // Emerald
      'rgba(234, 88, 12, 0.8)',    // Orange
      'rgba(251, 191, 36, 0.8)',   // Amber
      'rgba(239, 68, 68, 0.8)',    // Red
      'rgba(168, 85, 247, 0.8)',   // Purple
    ];

    return {
      labels: typesPaiement.types.map(t => t.type_paiement),
      datasets: [{
        data: typesPaiement.types.map(t => Math.round(t.montant_total)),
        backgroundColor: colors.slice(0, typesPaiement.types.length),
        borderWidth: 2,
        borderColor: '#fff'
      }]
    };
  }, [typesPaiement]);

  const weekData = useMemo(() => {
    if (!paiementsParSemaine?.semaines?.length) return null;
    return {
      labels: paiementsParSemaine.semaines.map(s => `Semaine ${s.numero}`),
      datasets: [{
        label: 'Montant (FCFA)',
        data: paiementsParSemaine.semaines.map(s => s.montant_total),
        backgroundColor: 'rgba(168, 85, 247, 0.7)',
        borderColor: 'rgba(168, 85, 247, 1)',
        borderWidth: 1
      }]
    };
  }, [paiementsParSemaine]);

  const formatMontant = (n) => new Intl.NumberFormat('fr-FR').format(Math.round(n));
  const formatPct = (n) => (n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded shadow">
        <h1 className="text-2xl font-bold mb-2">Reporting & Taux de recouvrement</h1>
        <p className="text-gray-600 text-sm">Formule annuelle: (Paiements Déc N-1 + Paiements Jan..Déc N) / (Factures Déc N-1 + Factures Jan..Déc N)</p>
        <div className="mt-4 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Année</label>
            <input type="number" value={year} onChange={e=>setYear(parseInt(e.target.value)||thisYear)} className="border rounded px-3 py-2 w-24 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Mois</label>
            <select value={month} onChange={e=>setMonth(parseInt(e.target.value))} className="border rounded px-3 py-2 text-sm">
              {monthLabels.map((l,i)=>(<option key={i} value={i+1}>{i+1} - {l}</option>))}
            </select>
          </div>
          {loading && <div className="text-sm text-gray-500">Chargement…</div>}
          {error && <div className="text-sm text-red-600">{error}</div>}
        </div>
      </div>

      {/* ANNUEL */}
      {annual && (
        <div className="bg-white p-6 rounded shadow">
          <h2 className="text-lg font-semibold mb-3">Taux annuel {annual.year}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div className="p-4 border rounded bg-gray-50">
              <p className="text-xs text-gray-500">Paiements Déc (Y-1)</p>
              <p className="text-lg font-bold text-emerald-600">{formatMontant(annual.previousDecember.paiements)} FCFA</p>
            </div>
            <div className="p-4 border rounded bg-gray-50">
              <p className="text-xs text-gray-500">Paiements Jan..Déc (Y)</p>
              <p className="text-lg font-bold text-emerald-600">{formatMontant(annual.currentYear.paiements)} FCFA</p>
            </div>
            <div className="p-4 border rounded bg-gray-50">
              <p className="text-xs text-gray-500">Factures Déc (Y-1)</p>
              <p className="text-lg font-bold text-indigo-600">{formatMontant(annual.previousDecember.factures)} FCFA</p>
            </div>
            <div className="p-4 border rounded bg-gray-50">
              <p className="text-xs text-gray-500">Factures Jan..Déc (Y)</p>
              <p className="text-lg font-bold text-indigo-600">{formatMontant(annual.currentYear.factures)} FCFA</p>
            </div>
          </div>
          <div className="mt-4 p-4 rounded bg-orange-50 border border-orange-200">
            <p className="text-sm">Taux annuel = <strong>{formatPct(annual.taux)}</strong></p>
            <p className="text-xs text-gray-500 mt-1">Total Paiements considérés: {formatMontant(annual.totalPaiementsConsideres)} FCFA | Total Factures considérées: {formatMontant(annual.totalFacturesConsideres)} FCFA</p>
          </div>
        </div>
      )}

      {/* MENSUEL SELECTED */}
      {selectedMonthData && (
        <div className="bg-white p-6 rounded shadow">
          <h2 className="text-lg font-semibold mb-3">Taux mensuel {selectedMonthData.month}/{selectedMonthData.year}</h2>
          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div className="p-4 border rounded bg-gray-50">
              <p className="text-xs text-gray-500">Factures mois</p>
              <p className="text-lg font-bold text-indigo-600">{formatMontant(selectedMonthData.factures)} FCFA</p>
            </div>
            <div className="p-4 border rounded bg-gray-50">
              <p className="text-xs text-gray-500">Paiements mois</p>
              <p className="text-lg font-bold text-emerald-600">{formatMontant(selectedMonthData.paiements)} FCFA</p>
            </div>
            <div className="p-4 border rounded bg-gray-50">
              <p className="text-xs text-gray-500">Taux recouvrement</p>
              <p className={`text-lg font-bold ${selectedMonthData.taux>=90?'text-green-600':selectedMonthData.taux>=60?'text-yellow-600':'text-red-600'}`}>{formatPct(selectedMonthData.taux)}</p>
            </div>
          </div>
        </div>
      )}

      {/* GRAPHIQUES */}
      <div className="bg-white p-6 rounded shadow space-y-8">
        <h2 className="text-lg font-semibold">Evolution mensuelle {year}</h2>
        <div className="grid lg:grid-cols-2 gap-8">
          <div>
            <h3 className="text-sm font-medium mb-2">Factures vs Paiements</h3>
            <Bar data={barData} options={{ responsive: true, plugins:{ legend:{ position:'bottom' }}}} />
          </div>
          <div>
            <h3 className="text-sm font-medium mb-2">Taux de recouvrement (%)</h3>
            <Line data={lineData} options={{ responsive:true, scales:{ y:{ beginAtZero:true, ticks:{ callback:(v)=> v+'%' }}} , plugins:{ legend:{ position:'bottom' }}}} />
          </div>
        </div>
      </div>

      {/* TYPES DE PAIEMENT */}
      {typesPaiement && typesPaiement.types && typesPaiement.types.length > 0 && (
        <div className="bg-white p-6 rounded shadow space-y-6">
          <h2 className="text-lg font-semibold">Répartition par type de paiement - {year}</h2>
          <div className="grid lg:grid-cols-2 gap-8">
            <div className="flex items-center justify-center">
              <div className="w-full max-w-sm">
                <h3 className="text-sm font-medium mb-4 text-center">Montants par type</h3>
                {pieData && <Pie data={pieData} options={{ responsive:true, maintainAspectRatio:true, plugins:{ legend:{ position:'bottom' }}}} />}
              </div>
            </div>
            <div>
              <h3 className="text-sm font-medium mb-3">Détails</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Nombre</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Montant</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">%</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {typesPaiement.types.map((t, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="px-3 py-2 font-medium">{t.type_paiement}</td>
                        <td className="px-3 py-2 text-right">{t.nombre}</td>
                        <td className="px-3 py-2 text-right">{formatMontant(t.montant_total)} FCFA</td>
                        <td className="px-3 py-2 text-right font-semibold text-blue-600">{formatPct(t.pourcentage)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50">
                    <tr>
                      <td className="px-3 py-2 font-semibold" colSpan="2">Total</td>
                      <td className="px-3 py-2 text-right font-bold">{formatMontant(typesPaiement.total_general)} FCFA</td>
                      <td className="px-3 py-2 text-right font-bold">100%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Paiements par semaine */}
      {paiementsParSemaine && paiementsParSemaine.semaines && paiementsParSemaine.semaines.length > 0 && (
        <div className="bg-white p-6 rounded shadow">
          <h2 className="text-lg font-semibold mb-4">Paiements par semaine - {monthLabels[month-1]} {year}</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium mb-4">Répartition hebdomadaire</h3>
              {weekData && <Bar data={weekData} options={{ responsive:true, maintainAspectRatio:true, plugins:{ legend:{ display:false }}}} />}
            </div>
            <div>
              <h3 className="text-sm font-medium mb-3">Détails par semaine</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Semaine</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Nombre</th>
                      <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">Montant</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {paiementsParSemaine.semaines.map((s, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="px-3 py-2 font-medium">Semaine {s.numero}</td>
                        <td className="px-3 py-2 text-right">{s.nombre}</td>
                        <td className="px-3 py-2 text-right">{formatMontant(s.montant_total)} FCFA</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50">
                    <tr>
                      <td className="px-3 py-2 font-semibold">Total</td>
                      <td className="px-3 py-2 text-right font-bold">{paiementsParSemaine.statistiques.nombre_total}</td>
                      <td className="px-3 py-2 text-right font-bold">{formatMontant(paiementsParSemaine.statistiques.total_mois)} FCFA</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-semibold" colSpan="2">Moyenne par semaine</td>
                      <td className="px-3 py-2 text-right font-bold text-purple-600">{formatMontant(paiementsParSemaine.statistiques.moyenne_par_semaine)} FCFA</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

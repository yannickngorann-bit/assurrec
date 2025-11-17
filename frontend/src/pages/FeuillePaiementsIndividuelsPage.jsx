import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import * as XLSX from 'xlsx';

// Page d'aperçu global des paiements individuels avec agrégation mensuelle
function SuiviPaiementsIndividuelsPage() {
  const [loading, setLoading] = useState(true);
  const [individuels, setIndividuels] = useState([]);
  const [paiements, setPaiements] = useState([]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: '' });

  const showToast = (message, type='info', duration=3000) => {
    setToast({ show:true, message, type });
    setTimeout(()=> setToast({ show:false, message:'', type:'' }), duration);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [resInd, resPay] = await Promise.all([
        api.get('/individuels'),
        api.get('/paiements_individuels')
      ]);
      setIndividuels(resInd.data || []);
      setPaiements(resPay.data || []);
    } catch (e) {
      console.error(e);
      showToast('Erreur chargement des données', 'error', 5000);
    } finally {
      setLoading(false);
    }
  };

  useEffect(()=> { loadData(); }, []);

  // Préparer structure agrégée
  const MONTH_LABELS = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];

  const rows = useMemo(() => {
    // Index des paiements par contrat (par mois pour l'année) et date d'enregistrement (premier paiement toutes années)
    const byContrat = paiements.filter(p => p.date_paiement).reduce((acc, p) => {
      const d = new Date(p.date_paiement);
      if (isNaN(d.getTime())) return acc;
      const key = p.contrat_id;
      // Préparer structure
      if (!acc[key]) acc[key] = { months: Array(12).fill(0), firstDate: null };
      // Date d'enregistrement (premier paiement, toutes années)
      if (!acc[key].firstDate || d < acc[key].firstDate) acc[key].firstDate = d;
      // Somme mensuelle pour l'année sélectionnée
      if (d.getFullYear() === year) {
        const m = d.getMonth(); // 0-11
        acc[key].months[m] += parseFloat(p.montant || p.montant_paye || 0);
      }
      return acc;
    }, {});

    return individuels
      .filter(ind => {
        // Filtrer uniquement les clients qui ont effectué au moins un paiement
        const rec = byContrat[ind.id];
        if (!rec) return false; // Pas de paiement du tout
        
        const hasPayment = rec.months.some(m => m > 0); // Au moins un mois avec paiement
        if (!hasPayment) return false;
        
        // Filtrer par recherche
        if (!search) return true;
        const s = search.toLowerCase();
        return (
          (ind.nom_client||'').toLowerCase().includes(s) ||
          (ind.numero_police||'').toLowerCase().includes(s) ||
          (ind.banque||'').toLowerCase().includes(s)
        );
      })
      .map(ind => {
        const rec = byContrat[ind.id];
        const months = rec?.months || Array(12).fill(0);
        const total = months.reduce((a,b)=>a+b,0);
        const prime = parseFloat(ind.prime_annuelle || 0);
        return {
          id: ind.id,
            banque: ind.banque || '',
            police: ind.numero_police || '',
            client: ind.nom_client || '',
            dateEnreg: rec?.firstDate || null,
            prime,
            months,
            total,
            // reste retiré de l'affichage
        };
      })
      .sort((a,b)=> (a.client||'').localeCompare(b.client||''));
  }, [individuels, paiements, year, search]);

  const totalGlobalPrime = rows.reduce((s,r)=> s + r.prime, 0);
  const totalGlobalPayes = rows.reduce((s,r)=> s + r.total, 0);
  const monthlyTotals = useMemo(() => {
    const arr = Array(12).fill(0);
    rows.forEach(r => {
      (r.months || []).forEach((m, i) => {
        arr[i] += parseFloat(m || 0);
      });
    });
    return arr;
  }, [rows]);

  const formatMontant = (n) => Math.round(n).toLocaleString('fr-FR');

  const exportExcel = () => {
    const header = ['Date enreg.','Client','Police','Prime', ...MONTH_LABELS, 'Total Payé'];
    const dataRows = rows.map(r => [
      r.dateEnreg ? new Date(r.dateEnreg).toLocaleDateString('fr-FR') : '',
      r.client,
      r.police,
      formatMontant(r.prime),
      ...r.months.map(m => m ? formatMontant(m) : ''),
      formatMontant(r.total)
    ]);
    const summary = ['TOTAL','','','', ...Array(12).fill(''), formatMontant(totalGlobalPayes)];
    const ws = XLSX.utils.aoa_to_sheet([
      ['Feuille Paiements Individuels Année ' + year],
      [],
      header,
      ...dataRows,
      [],
      summary
    ]);
    ws['!cols'] = [
      { wch: 15 }, { wch: 16 }, { wch: 28 }, { wch: 12 },
      ...MONTH_LABELS.map(()=> ({ wch: 10 })),
      { wch: 12 }, { wch: 12 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Feuille');
    XLSX.writeFile(wb, `Feuille_Paiements_Individuels_${year}.xlsx`);
  };

  if (loading) return <div className='p-8'>Chargement...</div>;

  return (
    <div className='space-y-4'>
      {toast.show && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded shadow-lg ${toast.type==='success'?'bg-green-600':toast.type==='error'?'bg-red-600':'bg-blue-600'} text-white`}>{toast.message}</div>
      )}
      <div className='flex items-center justify-between'>
        <h2 className='text-2xl font-bold text-gray-900'>Feuille Paiements Individuels</h2>
        <div className='flex gap-2'>
          <button onClick={exportExcel} className='bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2'>📊 <span>Exporter</span></button>
        </div>
      </div>

      {/* Filtres */}
      <div className='bg-white p-4 rounded shadow'>
        <div className='grid grid-cols-1 md:grid-cols-4 gap-4'>
          <div>
            <label className='block text-sm font-semibold mb-1'>Recherche</label>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder='Client, police, banque...' className='w-full border rounded px-3 py-2 text-sm' />
          </div>
          <div>
            <label className='block text-sm font-semibold mb-1'>Année</label>
            <select value={year} onChange={e=>setYear(parseInt(e.target.value))} className='w-full border rounded px-3 py-2 text-sm'>
              {[2023,2024,2025,2026].map(y=> <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className='flex items-end'>
            <button onClick={()=>{ setSearch(''); setYear(new Date().getFullYear()); }} className='w-full border rounded px-3 py-2 text-sm hover:bg-gray-50'>Réinitialiser</button>
          </div>
          <div className='flex items-end'>
            <div className='text-sm text-gray-600'>Lignes: {rows.length}</div>
          </div>
        </div>
        <div className='mt-3 flex flex-wrap gap-4 text-sm font-semibold text-gray-700'>
          <span>Total primes: {formatMontant(totalGlobalPrime)} FCFA</span>
          <span>Total payé: {formatMontant(totalGlobalPayes)} FCFA</span>
        </div>
      </div>

      {/* Tableau */}
      <div className='bg-white rounded shadow overflow-auto'>
        <table className='min-w-full divide-y divide-gray-200 text-sm'>
          <thead className='bg-gray-50'>
            <tr>
              <th className='px-4 py-2 text-left font-medium text-gray-500 uppercase'>Banque</th>
              <th className='px-4 py-2 text-left font-medium text-gray-500 uppercase'>Police</th>
              <th className='px-4 py-2 text-left font-medium text-gray-500 uppercase'>Client</th>
              <th className='px-4 py-2 text-right font-medium text-gray-500 uppercase'>Prime</th>
              {MONTH_LABELS.map(m => <th key={m} className='px-3 py-2 text-right font-medium text-gray-500 uppercase'>{m}</th>)}
              <th className='px-4 py-2 text-right font-medium text-gray-500 uppercase'>Total Payé</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-gray-200'>
            {rows.length === 0 && (
              <tr><td colSpan={4+12+1} className='px-6 py-8 text-center text-gray-500'>Aucune donnée</td></tr>
            )}
            {rows.map(r => (
              <tr key={r.id} className='hover:bg-gray-50'>
                <td className='px-4 py-2'>{r.banque || '—'}</td>
                <td className='px-4 py-2'>{r.police || '—'}</td>
                <td className='px-4 py-2'>{r.client || '—'}</td>
                <td className='px-4 py-2 text-right'>{r.prime ? formatMontant(r.prime) : '—'}</td>
                {r.months.map((m,idx) => <td key={idx} className='px-3 py-2 text-right'>{m ? formatMontant(m) : '—'}</td>)}
                <td className='px-4 py-2 text-right font-semibold text-green-600'>{r.total ? formatMontant(r.total) : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className='bg-gray-50 border-t'>
            <tr>
              <td colSpan={4} className='px-4 py-2 text-right font-semibold text-gray-700'>Total mois</td>
              {monthlyTotals.map((t, idx) => (
                <td key={idx} className='px-3 py-2 text-right font-semibold text-gray-800'>
                  {t ? formatMontant(t) : '—'}
                </td>
              ))}
              <td className='px-4 py-2 text-right font-bold text-green-700'>
                {totalGlobalPayes ? formatMontant(totalGlobalPayes) : '—'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default SuiviPaiementsIndividuelsPage;

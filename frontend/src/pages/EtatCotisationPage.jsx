import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import api from '../services/api';

export default function EtatCotisationPage() {
  const [loading, setLoading] = useState(true);
  const [societes, setSocietes] = useState([]);
  const [factures, setFactures] = useState([]);
  const [paiements, setPaiements] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [typeFilter, setTypeFilter] = useState('SS'); // par défaut regrouper SS
  const [groupByType, setGroupByType] = useState(false); // regrouper par type désactivé par défaut
  const [detailTarget, setDetailTarget] = useState(null); // { mode: 'societe'|'type', id?: number, type?: string }
  const [search, setSearch] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]); // sélection pour impression
  const [printing, setPrinting] = useState(false);
  const [printPayload, setPrintPayload] = useState({ mode: null, type: null, items: [] });
  const [preparerName, setPreparerName] = useState(() => localStorage.getItem('assurrec_prepared_by') || '');
  const [printDate, setPrintDate] = useState(null);
  // Suppression de l'expansion mensuelle des paiements (requis)

  useEffect(() => {
    // Persister le nom du préparateur
    try { localStorage.setItem('assurrec_prepared_by', preparerName || ''); } catch {}
  }, [preparerName]);

  const formatDateTimeFR = (value) => {
    if (!value) return '';
    const d = (value instanceof Date) ? value : new Date(value);
    try {
      const datePart = new Intl.DateTimeFormat('fr-FR', { year: 'numeric', month: 'long', day: '2-digit' }).format(d);
      const timePart = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(d);
      return `${datePart} à ${timePart}`;
    } catch {
      return d.toLocaleString('fr-FR');
    }
  };

  const formatDateFR = (value) => {
    if (!value) return '—';
    try {
      const d = (value instanceof Date) ? value : new Date(value);
      return new Intl.DateTimeFormat('fr-FR', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    } catch {
      return '—';
    }
  };

  // Helpers robustes pour le chèque (gestion des accents/majuscules et de schémas de données variés)
  const normalize = (v) => (v ?? '').toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const isChequePayment = (p) => {
    if (!p) return false;
    const m = normalize(p.mode_paiement);
    const r = normalize(p.reference);
    // couvre: 'cheque', 'chèque', variantes, et cas où c'est stocké dans reference
    return m.includes('cheq') || r.includes('cheq');
  };
  const getChequeNumber = (p) => (p?.numero_cheque || p?.num_cheque || p?.numero || p?.no_cheque || p?.cheque_number || null);
  const getBankName = (p) => (p?.banque || p?.bank || null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [sRes, fRes, pRes] = await Promise.all([
          api.get('/societes'),
          api.get('/factures'),
          api.get('/paiements'),
        ]);
        setSocietes(sRes.data || []);
        setFactures(fRes.data || []);
        setPaiements(pRes.data || []);
      } catch (e) {
        console.error('Erreur chargement données état cotisation:', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const years = useMemo(() => {
    const set = new Set();
    factures.forEach(f => {
      if (f.date_facture) set.add(new Date(f.date_facture).getFullYear());
    });
    if (!set.size) set.add(new Date().getFullYear());
    const arr = Array.from(set).sort((a,b) => b - a);
    return arr;
  }, [factures]);

  const societesFiltered = useMemo(() => {
    const term = (search || '').toLowerCase().trim();
    return societes
      .filter(s => !typeFilter || (s.type || '') === typeFilter)
      .filter(s => !term || (s.nom || '').toLowerCase().includes(term))
      .sort((a,b) => (a.nom || '').localeCompare(b.nom || ''));
  }, [societes, typeFilter, search]);

  // Suggestions de recherche (noms de sociétés), adaptées aux longs noms
  useEffect(() => {
    const term = (search || '').toLowerCase().trim();
    if (!term) { setSuggestions([]); return; }
    // Limiter aux sociétés du type sélectionné pour plus de pertinence
    const pool = societes.filter(s => !typeFilter || (s.type || '') === typeFilter);
    const uniq = Array.from(new Set(
      pool
        .map(s => s.nom || '')
        .filter(Boolean)
        .filter(n => n.toLowerCase().includes(term))
    ));
    setSuggestions(uniq.slice(0, 10));
  }, [search, societes, typeFilter]);

  // Map factureId -> { societe_id, year, monthIndex, montant }
  const factureInfo = useMemo(() => {
    const map = new Map();
    factures.forEach(f => {
      if (!f.date_facture) return;
      const d = new Date(f.date_facture);
      map.set(f.id, {
        societe_id: parseInt(f.societe_id),
        year: d.getFullYear(),
        month: d.getMonth(),
        montant: parseFloat(f.montant || 0) || 0,
      });
    });
    return map;
  }, [factures]);

  // Calcul par société
  const rows = useMemo(() => {
    const bySociete = new Map();

    // Init structures pour les sociétés filtrées
    societesFiltered.forEach(s => {
      bySociete.set(s.id, {
        societe: s,
        invoicesByMonth: Array(12).fill(0),
        paymentsByMonth: Array(12).fill(0),
        totalFactures: 0,
        totalPayes: 0,
      });
    });

    // Cumuler factures de l'année
    factures.forEach(f => {
      if (!f.date_facture) return;
      const d = new Date(f.date_facture);
      if (d.getFullYear() !== selectedYear) return;
      const sid = parseInt(f.societe_id);
      if (!bySociete.has(sid)) return;
      const entry = bySociete.get(sid);
      const montant = parseFloat(f.montant || 0) || 0;
      const m = d.getMonth();
      entry.invoicesByMonth[m] += montant;
      entry.totalFactures += montant;
    });

    // Cumuler paiements liés aux factures de l'année (selon le mois de la facture)
    paiements.forEach(p => {
      const info = factureInfo.get(p.facture_id);
      if (!info) return; // paiement orphelin
      if (info.year !== selectedYear) return; // ne compter que les factures de l'année
      const sid = info.societe_id;
      if (!bySociete.has(sid)) return;
      const entry = bySociete.get(sid);
      const montant = parseFloat(p.montant_paye || 0) || 0;
      const m = info.month; // rattacher au mois de la facture
      entry.paymentsByMonth[m] += montant;
      entry.totalPayes += montant;
    });

    // Construire lignes finales
    const res = [];
    for (const [sid, data] of bySociete.entries()) {
      const moisImpayes = data.invoicesByMonth.reduce((acc, inv, idx) => acc + (inv > data.paymentsByMonth[idx] ? 1 : 0), 0);
      const reste = Math.max(0, (data.totalFactures - data.totalPayes));
      res.push({
        id: sid,
        nom: data.societe.nom,
        type: data.societe.type || '',
        moisImpayes,
        totalFactures: data.totalFactures,
        totalPayes: data.totalPayes,
        reste,
      });
    }

    // Trier par reste décroissant
    res.sort((a,b) => b.reste - a.reste);
    // Si regroupement par type actif et un type est sélectionné
    if (groupByType && typeFilter) {
      // Agréger toutes les sociétés dans une ligne unique
      const agg = {
        id: 'GROUP-'+typeFilter,
        nom: `Groupe ${typeFilter}`,
        type: typeFilter,
        moisImpayes: 0,
        totalFactures: 0,
        totalPayes: 0,
        reste: 0,
      };
      res.forEach(r => {
        agg.totalFactures += r.totalFactures;
        agg.totalPayes += r.totalPayes;
      });
      agg.reste = Math.max(0, agg.totalFactures - agg.totalPayes);
      // Mois impayés agrégés: recalculer à partir des factures/paiements cumulés mensuels
      // Pour précision on refait un passage :
      const monthlyInvoices = Array(12).fill(0);
      const monthlyPayments = Array(12).fill(0);
      factures.forEach(f => {
        if (!f.date_facture) return;
        const d = new Date(f.date_facture);
        if (d.getFullYear() !== selectedYear) return;
        const sObj = societes.find(s => s.id === parseInt(f.societe_id));
        if (!sObj || (sObj.type || '') !== typeFilter) return;
        monthlyInvoices[d.getMonth()] += parseFloat(f.montant || 0) || 0;
      });
      paiements.forEach(p => {
        const info = factureInfo.get(p.facture_id);
        if (!info) return;
        if (info.year !== selectedYear) return;
        const sObj = societes.find(s => s.id === info.societe_id);
        if (!sObj || (sObj.type || '') !== typeFilter) return;
        monthlyPayments[info.month] += parseFloat(p.montant_paye || 0) || 0;
      });
      agg.moisImpayes = monthlyInvoices.reduce((acc, inv, idx) => acc + (inv > monthlyPayments[idx] ? 1 : 0), 0);
      return [agg];
    }

    return res;
  }, [societesFiltered, factures, paiements, selectedYear, factureInfo, groupByType, typeFilter, societes]);

  const totals = useMemo(() => {
    return rows.reduce((acc, r) => {
      acc.totalFactures += r.totalFactures;
      acc.totalPayes += r.totalPayes;
      acc.reste += r.reste;
      acc.moisImpayes += r.moisImpayes;
      return acc;
    }, { totalFactures: 0, totalPayes: 0, reste: 0, moisImpayes: 0 });
  }, [rows]);

  const formatFCFA = (n) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);

  const distinctTypes = useMemo(() => {
    return Array.from(new Set(societes.map(s => s.type).filter(Boolean))).sort();
  }, [societes]);

  const fullMonthNames = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  // Types à afficher en format compact (badge réduit)
  const compactTypes = ['SS','EPN','CORPORATES','TRESOR'];
  // Affichage conditionnel de la colonne Type: cachée quand un type est filtré (ex: EPN)
  const showTypeColumn = !typeFilter;

  // Calcule un breakdown mensuel pour une société ou un type (avec liste des paiements par mois)
  const computeMonthlyBreakdown = (opts) => {
    const invoices = Array(12).fill(0);
    const payments = Array(12).fill(0);
    const paymentDetails = Array.from({ length: 12 }, () => []);
    if (opts.mode === 'societe' && opts.id) {
      factures.forEach(f => {
        if (!f.date_facture) return;
        const d = new Date(f.date_facture);
        if (d.getFullYear() !== selectedYear) return;
        if (parseInt(f.societe_id) !== parseInt(opts.id)) return;
        invoices[d.getMonth()] += parseFloat(f.montant || 0) || 0;
      });
      paiements.forEach(p => {
        const info = factureInfo.get(p.facture_id);
        if (!info) return;
        if (info.year !== selectedYear) return;
        if (parseInt(info.societe_id) !== parseInt(opts.id)) return;
        payments[info.month] += parseFloat(p.montant_paye || 0) || 0;
        paymentDetails[info.month].push(p);
      });
    } else if (opts.mode === 'type' && opts.type) {
      factures.forEach(f => {
        if (!f.date_facture) return;
        const d = new Date(f.date_facture);
        if (d.getFullYear() !== selectedYear) return;
        const sObj = societes.find(s => s.id === parseInt(f.societe_id));
        if (!sObj || (sObj.type || '') !== opts.type) return;
        invoices[d.getMonth()] += parseFloat(f.montant || 0) || 0;
      });
      paiements.forEach(p => {
        const info = factureInfo.get(p.facture_id);
        if (!info) return;
        if (info.year !== selectedYear) return;
        const sObj = societes.find(s => s.id === info.societe_id);
        if (!sObj || (sObj.type || '') !== opts.type) return;
        payments[info.month] += parseFloat(p.montant_paye || 0) || 0;
        paymentDetails[info.month].push(p);
      });
    }
    const rows = fullMonthNames.map((name, idx) => {
      const inv = invoices[idx];
      const pay = payments[idx];
      const reste = Math.max(0, inv - pay);
      const statut = inv === 0 && pay === 0 ? '—' : (reste <= 0 ? 'Payé' : (pay > 0 ? 'Partiel' : 'Impayé'));
      return { moisIndex: idx, mois: name, factures: inv, paye: pay, reste, statut, paiements: paymentDetails[idx] };
    });
    const totalFactures = invoices.reduce((a,b)=>a+b,0);
    const totalPayes = payments.reduce((a,b)=>a+b,0);
    const totalReste = Math.max(0, totalFactures - totalPayes);
    const moisPayes = rows.filter(r => r.reste <= 0 && (r.factures>0 || r.paye>0)).map(r => r.mois);
    const moisImpayes = rows.filter(r => r.reste > 0).map(r => r.mois);
    const nombreMoisPayes = moisPayes.length;
    const nombreMoisImpayes = moisImpayes.length;
    return { rows, totalFactures, totalPayes, totalReste, moisPayes, moisImpayes, nombreMoisPayes, nombreMoisImpayes };
  };

  // (plus de métadonnées globales dans l'entête; détails affichés par ligne)

  const openDetailForRow = (r) => {
    if (typeof r.id === 'number') {
      setDetailTarget({ mode: 'societe', id: r.id });
    } else if (typeof r.id === 'string' && r.id.startsWith('GROUP-')) {
      setDetailTarget({ mode: 'type', type: r.type });
    }
  };

  const closeDetail = () => setDetailTarget(null);

  // Navigation entre états
  const navigateDetail = (direction) => {
    if (!detailTarget) return;
    const currentIndex = rows.findIndex(r => {
      if (detailTarget.mode === 'societe') return r.id === detailTarget.id;
      if (detailTarget.mode === 'type') return r.type === detailTarget.type;
      return false;
    });
    if (currentIndex === -1) return;
    const newIndex = direction === 'prev' ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= rows.length) return;
    openDetailForRow(rows[newIndex]);
  };

  // Sélection lignes
  const toggleSelect = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const toggleSelectAll = (checked) => {
    if (checked) {
      setSelectedIds(rows.map(r => r.id).filter(v => typeof v === 'number'));
    } else {
      setSelectedIds([]);
    }
  };

  // Impression
  const printByType = () => {
    if (!typeFilter) { alert('Veuillez d\'abord choisir un type.'); return; }
    const title = `Groupe ${typeFilter}`;
    const detail = computeMonthlyBreakdown({ mode: 'type', type: typeFilter });
    setPrintPayload({ mode: 'type', type: typeFilter, items: [{ title, detail }] });
    setPrintDate(new Date());
    setPrinting(true);
    setTimeout(() => { window.print(); setTimeout(() => setPrinting(false), 250); }, 100);
  };
  const printSelection = () => {
    const ids = selectedIds.filter(Boolean);
    if (!ids.length) { alert('Veuillez sélectionner au moins une société.'); return; }
    const items = ids.map(id => {
      const soc = societes.find(s => s.id === id);
      const title = soc ? `${soc.nom} ${soc.type ? '('+soc.type+')' : ''}` : `Société #${id}`;
      const detail = computeMonthlyBreakdown({ mode: 'societe', id });
      return { title, detail };
    });
    setPrintPayload({ mode: 'selection', type: null, items });
    setPrintDate(new Date());
    setPrinting(true);
    setTimeout(() => { window.print(); setTimeout(() => setPrinting(false), 250); }, 100);
  };

  const exportDetailToExcel = (detail, title) => {
    const headerTitle = [`Etat de cotisation — ${title}`];
    const headerYear = ['Année', selectedYear];
    let infoLine = [];
    if (detailTarget?.mode === 'societe' && detailTarget.id) {
      const soc = societes.find(s => s.id === detailTarget.id);
      if (soc) infoLine = ['Type', soc.type || ''];
    } else if (detailTarget?.mode === 'type') {
      infoLine = ['Groupe', detailTarget.type || ''];
    }
    const totalsLine1 = ['Total factures', detail.totalFactures];
    const totalsLine2 = ['Total payé', detail.totalPayes];
    const totalsLine3 = ['Reste à payer', detail.totalReste];
    const moisPayesLine = ['Mois payés', detail.moisPayes.join(', ') || '—'];
    const moisImpayesLine = ['Mois impayés', detail.moisImpayes.join(', ') || '—'];

    const aoa = [
      headerTitle,
      headerYear,
      infoLine.length ? infoLine : ['',''],
      totalsLine1,
      totalsLine2,
      totalsLine3,
      moisPayesLine,
      moisImpayesLine,
      [],
      ['Mois','Total Factures','Total Payé','Référence','Banque','N° chèque','Date règlement','Reste à payer','Statut'],
      ...detail.rows.map(r => {
        const p = (r.paiements && r.paiements[0]) ? r.paiements[0] : null;
        const numCheque = p && isChequePayment(p) ? (getChequeNumber(p)) : null;
  const reference = p ? (numCheque ? 'CHEQUE' : (p.reference || p.ref || p.reference_paiement || '—')) : '—';
        const banque = p ? (getBankName(p) || '—') : '—';
        const dateReg = p ? formatDateFR(p.date_reglement) : '—';
        const moisLabel = r.paiements && r.paiements.length > 1
          ? `${r.mois} (${r.paiements.length} paiement${r.paiements.length>1?'s':''})`
          : r.mois;
        return [moisLabel, r.factures, r.paye, reference, banque, numCheque || '—', dateReg, r.reste, r.statut];
      }),
      ['Totaux', detail.totalFactures, detail.totalPayes, '', '', '', '', detail.totalReste, '']
    ];

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 20 }, // Mois
      { wch: 18 }, // Total Factures
      { wch: 18 }, // Total Payé
      { wch: 16 }, // Référence
      { wch: 16 }, // Banque
      { wch: 16 }, // N° chèque
      { wch: 18 }, // Date règlement
      { wch: 18 }, // Reste à payer
      { wch: 16 }, // Statut
    ];
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Etat');
    const safeTitle = title.replace(/[^a-zA-Z0-9_-]+/g, '_');
    XLSX.writeFile(wb, `Etat_Cotisation_${safeTitle}_${selectedYear}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* Styles et zone d\'impression */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          .page-break { page-break-after: always; }
        }
        .print-only { display: none; }
      `}</style>
      {printing && (
        <div className="print-only">
          {printPayload.items.map((it, idx) => (
            <div key={idx} style={{ padding: '12px' }} className={idx < printPayload.items.length - 1 ? 'page-break' : ''}>
              {/* En-tête répété sur chaque page */}
              <div style={{ marginBottom: '8px' }}>
                <h1 style={{ margin: 0, fontSize: '18pt' }}>Etat de cotisation</h1>
                <p style={{ margin: 0, color: '#555' }}>Année {selectedYear}</p>
                <div style={{ marginTop: '4px', fontSize: '10pt', color: '#333' }}>
                  <span style={{ display: 'inline-block', marginRight: '16px' }}>Préparé par: <strong>{preparerName || '—'}</strong></span>
                  <span>Date d'édition: <strong>{formatDateTimeFR(printDate)}</strong></span>
                </div>
              </div>

              {/* Titre de la section (société / groupe) */}
              <h2 style={{ fontSize: '14pt', margin: '0 0 8px 0' }}>{it.title}</h2>
              
              {/* Informations résumées */}
              <div style={{ marginBottom: '8px', fontSize: '10pt', color: '#333', display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                <span><strong>Total factures:</strong> {formatFCFA(it.detail.totalFactures)} FCFA</span>
                <span style={{ color: '#15803d' }}><strong>Total payé:</strong> {formatFCFA(it.detail.totalPayes)} FCFA</span>
                <span style={{ color: '#dc2626' }}><strong>Reste à payer:</strong> {formatFCFA(it.detail.totalReste)} FCFA</span>
                <span style={{ color: '#15803d' }}><strong>Mois payés:</strong> {it.detail.nombreMoisPayes} mois</span>
                <span style={{ color: '#dc2626' }}><strong>Mois impayés:</strong> {it.detail.nombreMoisImpayes} mois</span>
              </div>
              
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10pt' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', borderBottom: '1px solid #ccc', padding: '6px' }}>Mois</th>
                    <th style={{ textAlign: 'right', borderBottom: '1px solid #ccc', padding: '6px' }}>Total factures</th>
                    <th style={{ textAlign: 'right', borderBottom: '1px solid #ccc', padding: '6px' }}>Total payé</th>
                    <th style={{ textAlign: 'center', borderBottom: '1px solid #ccc', padding: '6px' }}>Référence</th>
                    <th style={{ textAlign: 'center', borderBottom: '1px solid #ccc', padding: '6px' }}>Banque</th>
                    <th style={{ textAlign: 'center', borderBottom: '1px solid #ccc', padding: '6px' }}>N° chèque</th>
                    <th style={{ textAlign: 'center', borderBottom: '1px solid #ccc', padding: '6px' }}>Date règlement</th>
                    <th style={{ textAlign: 'right', borderBottom: '1px solid #ccc', padding: '6px' }}>Reste</th>
                    <th style={{ textAlign: 'right', borderBottom: '1px solid #ccc', padding: '6px' }}>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {it.detail.rows.map(r => {
                    const hasMultiple = r.paiements && r.paiements.length > 1;
                    const p = (r.paiements && r.paiements[0]) ? r.paiements[0] : null;
                    const numCheque = p && isChequePayment(p) ? getChequeNumber(p) : null;
                    const reference = p ? (numCheque ? 'CHEQUE' : (p.reference || p.ref || p.reference_paiement || '—')) : '—';
                    const banque = p ? (getBankName(p) || '—') : '—';
                    const dateReg = p ? formatDateFR(p.date_reglement) : '—';
                    return (
                      <React.Fragment key={r.moisIndex}>
                        <tr>
                          <td style={{ padding: '6px' }}>
                            {r.mois}
                            {hasMultiple && (
                              <span style={{
                                marginLeft: '8px',
                                fontSize: '11px',
                                background: '#ececec',
                                color: '#555',
                                padding: '2px 6px',
                                borderRadius: '12px',
                                display: 'inline-block'
                              }}>
                                ({r.paiements.length} paiement{r.paiements.length>1?'s':''})
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '6px', textAlign: 'right' }}>{formatFCFA(r.factures)}</td>
                          <td style={{ padding: '6px', textAlign: 'right' }}>{formatFCFA(r.paye)}</td>
                          <td style={{ padding: '6px', textAlign: 'center' }}>{hasMultiple ? '—' : reference}</td>
                          <td style={{ padding: '6px', textAlign: 'center' }}>{hasMultiple ? '—' : banque}</td>
                          <td style={{ padding: '6px', textAlign: 'center' }}>{hasMultiple ? '—' : numCheque}</td>
                          <td style={{ padding: '6px', textAlign: 'center' }}>{hasMultiple ? '—' : dateReg}</td>
                          <td style={{ padding: '6px', textAlign: 'right' }}>{formatFCFA(r.reste)}</td>
                          <td style={{ padding: '6px', textAlign: 'right' }}>{r.statut}</td>
                        </tr>
                        {hasMultiple && r.paiements.map((pp, idx) => (
                          <tr key={`p-${r.moisIndex}-${idx}`} style={{ background: '#f9fafb' }}>
                            {/* Mois en sous-ligne (remplacer N/A par le mois) */}
                            <td style={{ padding: '4px 6px 4px 24px' }}>{r.mois}</td>
                            {/* Total factures vide pour la sous-ligne */}
                            <td></td>
                            {/* Montant du paiement sous Total payé */}
                            <td style={{ padding: '4px 6px', textAlign: 'right' }}>{formatFCFA(parseFloat(pp.montant_paye || 0) || 0)}</td>
                            {/* Détails alignés sous leurs colonnes */}
                            <td style={{ padding: '4px 6px', textAlign: 'center' }}>
                              {isChequePayment(pp) && getChequeNumber(pp)
                                ? 'CHEQUE'
                                : (pp.reference || pp.ref || pp.reference_paiement || '—')}
                            </td>
                            <td style={{ padding: '4px 6px', textAlign: 'center' }}>{getBankName(pp) || '—'}</td>
                            <td style={{ padding: '4px 6px', textAlign: 'center' }}>{isChequePayment(pp) ? (getChequeNumber(pp) || '—') : '—'}</td>
                            <td style={{ padding: '4px 6px', textAlign: 'center' }}>{formatDateFR(pp.date_reglement)}</td>
                            {/* Reste et Statut vides pour la sous-ligne */}
                            <td></td>
                            <td></td>
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: '2px solid #333' }}>
                    <td style={{ padding: '6px', fontWeight: 'bold' }}>Totaux</td>
                    <td style={{ padding: '6px', textAlign: 'right', fontWeight: 'bold' }}>{formatFCFA(it.detail.totalFactures)}</td>
                    <td style={{ padding: '6px', textAlign: 'right', fontWeight: 'bold' }}>{formatFCFA(it.detail.totalPayes)}</td>
                    <td></td> {/* Référence */}
                    <td></td> {/* Banque */}
                    <td></td> {/* N° chèque */}
                    <td></td> {/* Date règlement */}
                    <td style={{ padding: '6px', textAlign: 'right', fontWeight: 'bold' }}>{formatFCFA(it.detail.totalReste)}</td>
                    <td></td> {/* Statut */}
                  </tr>
                </tfoot>
              </table>
            </div>
          ))}
        </div>
      )}
  <div className="bg-white shadow rounded-lg p-4 no-print">
        <h2 className="text-xl font-semibold mb-3">Etat de cotisation</h2>
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Année</label>
            <select value={selectedYear} onChange={e => setSelectedYear(parseInt(e.target.value))} className="w-full border rounded px-2 py-2">
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Type</label>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="w-full border rounded px-2 py-2">
              <option value="">Tous</option>
              {distinctTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <div className="mt-2 flex items-center gap-2">
              <input id="groupByType" type="checkbox" checked={groupByType} onChange={e => setGroupByType(e.target.checked)} />
              <label htmlFor="groupByType" className="text-xs text-gray-600">Regrouper par type</label>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-gray-500 mb-1">Rechercher une société</label>
            <div className="relative">
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Saisir le nom de la société..."
                className="w-full border rounded px-3 py-2"
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              />
              {searchFocused && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 bg-white border rounded shadow max-h-60 overflow-auto z-30">
                  {suggestions.map((sug, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="w-full text-left px-3 py-2 hover:bg-gray-100 text-sm whitespace-normal break-words leading-snug"
                      onMouseDown={(e) => { e.preventDefault(); }}
                      title={sug}
                      onClick={() => { setSearch(sug); setSearchFocused(false); }}
                    >{sug}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white shadow rounded-lg p-4 no-print">
        <div className="flex flex-wrap items-center gap-6 mb-3 text-sm">
          <div><span className="text-gray-600">Sociétés:</span> <span className="font-semibold">{rows.length}</span></div>
          <div><span className="text-gray-600">Mois impayés (somme):</span> <span className="font-semibold">{totals.moisImpayes}</span></div>
          <div><span className="text-gray-600">Total factures:</span> <span className="font-bold text-gray-800">{formatFCFA(totals.totalFactures)} FCFA</span></div>
          <div><span className="text-gray-600">Total payé:</span> <span className="font-bold text-green-700">{formatFCFA(totals.totalPayes)} FCFA</span></div>
          <div><span className="text-gray-600">Reste à payer:</span> <span className="font-bold text-red-600">{formatFCFA(totals.reste)} FCFA</span></div>
          <div className="flex items-center gap-2">
            <label className="text-gray-600">Préparé par:</label>
            <input value={preparerName} onChange={(e)=>setPreparerName(e.target.value)} placeholder="Nom du préparateur" className="border rounded px-2 py-1 text-sm" style={{ minWidth: '200px' }} />
          </div>
          <div className="ml-auto flex gap-2">
            <button onClick={printByType} className="px-3 py-1.5 bg-indigo-600 text-white rounded hover:bg-indigo-700">🖨️ Imprimer par type</button>
            <button onClick={printSelection} className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700">🖨️ Imprimer la sélection</button>
          </div>
        </div>

        {loading ? (
          <div className="text-center text-gray-500 py-12">Chargement…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full table-fixed divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-2 py-1.5 text-center w-8">
                    <input
                      type="checkbox"
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      checked={rows.length>0 && rows.every(r => typeof r.id === 'number' ? selectedIds.includes(r.id) : true)}
                    />
                  </th>
                  <th className="px-3 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-56 md:w-64 lg:w-72">Société</th>
                  {showTypeColumn && (
                    <th className="px-3 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-20 md:w-24">Type</th>
                  )}
                  <th className="px-3 py-1.5 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-20 md:w-24">Mois impayés</th>
                  <th className="px-3 py-1.5 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-28">Total factures</th>
                  <th className="px-3 py-1.5 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-28">Total payé</th>
                  <th className="px-3 py-1.5 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-28">Reste à payer</th>
                  <th className="px-3 py-1.5 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-28">Etat</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {rows.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-2 py-1.5 text-center">
                      {typeof r.id === 'number' ? (
                        <input type="checkbox" checked={selectedIds.includes(r.id)} onChange={() => toggleSelect(r.id)} />
                      ) : null}
                    </td>
                    <td className="px-3 py-1.5 overflow-hidden text-ellipsis whitespace-nowrap" title={r.nom}>{r.nom}</td>
                    {showTypeColumn && (
                      <td className="px-3 py-1.5 overflow-hidden text-ellipsis whitespace-nowrap text-gray-600" title={r.type}>
                        {r.type ? (
                          <span className={compactTypes.includes(r.type)
                            ? 'inline-block text-xs px-2 py-0.5 bg-gray-100 border border-gray-200 rounded'
                            : ''}>{r.type}</span>
                        ) : ''}
                      </td>
                    )}
                    <td className="px-3 py-1.5 text-right font-semibold font-mono">{r.moisImpayes}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{formatFCFA(r.totalFactures)}</td>
                    <td className="px-3 py-1.5 text-right text-green-700 font-mono">{formatFCFA(r.totalPayes)}</td>
                    <td className="px-3 py-1.5 text-right font-bold text-red-600 font-mono">{formatFCFA(r.reste)}</td>
                    <td className="px-3 py-1.5 text-right">
                      <button onClick={() => openDetailForRow(r)} className="px-2.5 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 text-xs">Afficher l'état</button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={showTypeColumn ? 8 : 7} className="px-3 py-8 text-center text-gray-500">Aucune donnée pour les filtres sélectionnés.</td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-gray-50">
                <tr>
                  <td />
                  <td className="px-3 py-1.5 font-semibold">Totaux</td>
                  {showTypeColumn && <td />}
                  <td className="px-3 py-1.5 text-right font-semibold">{totals.moisImpayes}</td>
                  <td className="px-3 py-1.5 text-right font-semibold">{formatFCFA(totals.totalFactures)}</td>
                  <td className="px-3 py-1.5 text-right font-semibold text-green-700">{formatFCFA(totals.totalPayes)}</td>
                  <td className="px-3 py-1.5 text-right font-bold text-red-700">{formatFCFA(totals.reste)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Modal détail état de cotisation */}
      {detailTarget && (() => {
        const title = detailTarget.mode === 'societe'
          ? (societes.find(s => s.id === detailTarget.id)?.nom || 'Société')
          : `Groupe ${detailTarget.type}`;
        const detail = computeMonthlyBreakdown(detailTarget);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center no-print">
            <div className="absolute inset-0 bg-black/40" onClick={closeDetail} />
            <div className="relative bg-white rounded-lg shadow-lg w-full max-w-5xl mx-4 my-6 md:my-10 max-h-[90vh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => navigateDetail('prev')}
                    disabled={rows.findIndex(r => detailTarget.mode === 'societe' ? r.id === detailTarget.id : r.type === detailTarget.type) === 0}
                    className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-xl font-bold"
                    title="Précédent"
                  >
                    ←
                  </button>
                  <div>
                    <h3 className="text-lg font-semibold">Etat de cotisation — {title}</h3>
                    <p className="text-sm text-gray-600">Année {selectedYear}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => navigateDetail('next')}
                    disabled={rows.findIndex(r => detailTarget.mode === 'societe' ? r.id === detailTarget.id : r.type === detailTarget.type) === rows.length - 1}
                    className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-xl font-bold"
                    title="Suivant"
                  >
                    →
                  </button>
                  <button onClick={closeDetail} className="text-gray-500 hover:text-gray-700 text-xl">✕</button>
                </div>
              </div>
              <div className="px-4 pt-3 pb-2 border-b text-sm flex flex-wrap gap-6">
                <div><span className="text-gray-600">Total factures:</span> <span className="font-semibold">{formatFCFA(detail.totalFactures)} FCFA</span></div>
                <div><span className="text-gray-600">Total payé:</span> <span className="font-semibold text-green-700">{formatFCFA(detail.totalPayes)} FCFA</span></div>
                <div><span className="text-gray-600">Reste à payer:</span> <span className="font-semibold text-red-600">{formatFCFA(detail.totalReste)} FCFA</span></div>
                <div><span className="text-gray-600">Mois payés:</span> <span className="font-semibold text-green-700">{detail.nombreMoisPayes} mois</span></div>
                <div><span className="text-gray-600">Mois impayés:</span> <span className="font-semibold text-red-600">{detail.nombreMoisImpayes} mois</span></div>
              </div>
              <div className="px-4 pt-3 pb-1 text-xs text-gray-600 flex flex-wrap gap-2">
                <div className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-green-500"></span> Mois payés: {detail.moisPayes.length ? detail.moisPayes.join(', ') : '—'}</div>
                <div className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-red-500"></span> Mois impayés: {detail.moisImpayes.length ? detail.moisImpayes.join(', ') : '—'}</div>
              </div>
              <div className="flex-1 p-4 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500">
                      <th className="py-2">Mois</th>
                      <th className="py-2 text-right">Total factures</th>
                      <th className="py-2 text-right">Total payé</th>
                      <th className="py-2 text-center">Référence</th>
                      <th className="py-2 text-center">Banque</th>
                      <th className="py-2 text-center">N° chèque</th>
                      <th className="py-2 text-center">Date règlement</th>
                      <th className="py-2 text-right">Reste</th>
                      <th className="py-2 text-right">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.rows.map(r => {
                      const hasMultiple = r.paiements && r.paiements.length > 1;
                      const first = r.paiements && r.paiements[0] ? r.paiements[0] : null;
                      const numCheque = first && isChequePayment(first) ? getChequeNumber(first) : null;
                      const reference = first ? (numCheque ? 'CHEQUE' : (first.reference || first.ref || first.reference_paiement || '—')) : '—';
                      const banque = first ? (getBankName(first) || '—') : '—';
                      const dateReg = first ? formatDateFR(first.date_reglement) : '—';

                      return (
                        <React.Fragment key={r.moisIndex}>
                          <tr className="border-t">
                            <td className="py-2">
                              {r.mois}
                              {hasMultiple && (
                                <span className="ml-2 inline-block text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                                  ({r.paiements.length} paiement{r.paiements.length>1?'s':''})
                                </span>
                              )}
                            </td>
                            <td className="py-2 text-right">{formatFCFA(r.factures)}</td>
                            <td className="py-2 text-right text-green-700">{formatFCFA(r.paye)}</td>
                            <td className="py-2 text-center">{hasMultiple ? '—' : reference}</td>
                            <td className="py-2 text-center">{hasMultiple ? '—' : banque}</td>
                            <td className="py-2 text-center">{hasMultiple ? '—' : numCheque}</td>
                            <td className="py-2 text-center">{hasMultiple ? '—' : dateReg}</td>
                            <td className={`py-2 text-right font-semibold ${r.reste>0?'text-red-600':''}`}>{formatFCFA(r.reste)}</td>
                            <td className="py-2 text-right">{r.statut}</td>
                          </tr>
                          {hasMultiple && r.paiements.map((p, idx) => (
                            <tr key={`m-${r.moisIndex}-${idx}`} className="bg-gray-50">
                              {/* Mois répété en sous-ligne */}
                              <td className="py-1 pl-6">{r.mois}</td>
                              {/* Total factures vide */}
                              <td />
                              {/* Montant du paiement sous Total payé */}
                              <td className="py-1 text-right text-green-700">{formatFCFA(parseFloat(p.montant_paye || 0) || 0)}</td>
                              {/* Détails alignés sous leurs colonnes */}
                              <td className="py-1 text-center">
                                {isChequePayment(p) && getChequeNumber(p)
                                  ? 'CHEQUE'
                                  : (p.reference || p.ref || p.reference_paiement || '—')}
                              </td>
                              <td className="py-1 text-center">{getBankName(p) || '—'}</td>
                              <td className="py-1 text-center">{isChequePayment(p) ? (getChequeNumber(p) || '—') : '—'}</td>
                              <td className="py-1 text-center">{formatDateFR(p.date_reglement)}</td>
                              {/* Reste et Statut vides sur sous-ligne */}
                              <td />
                              <td />
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t">
                      <td className="py-2 font-semibold">Totaux</td>
                      <td className="py-2 text-right font-semibold">{formatFCFA(detail.totalFactures)}</td>
                      <td className="py-2 text-right font-semibold text-green-700">{formatFCFA(detail.totalPayes)}</td>
                      <td></td>
                      <td></td>
                      <td></td>
                      <td className="py-2 text-right font-bold text-red-700">{formatFCFA(detail.totalReste)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="px-4 py-3 border-t flex items-center justify-end gap-3">
                <button
                  onClick={() => {
                    const items = [{ title, detail }];
                    setPrintPayload({ mode: detailTarget.mode, type: detailTarget.type || null, items });
                    setPrintDate(new Date());
                    setPrinting(true);
                    setTimeout(() => { window.print(); setTimeout(() => setPrinting(false), 250); }, 100);
                  }}
                  className="px-3 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700"
                >🖨️ Imprimer</button>
                <button onClick={() => exportDetailToExcel(detail, title)} className="px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">📊 Télécharger</button>
                <button onClick={closeDetail} className="px-3 py-2 border rounded hover:bg-gray-50">Fermer</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

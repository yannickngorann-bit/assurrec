import React, { useState, useEffect, useRef } from 'react';
import Modal from '../components/Modal';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';
import { canEdit } from '../utils/auth';

export default function FacturesPage() {
  const navigate = useNavigate();
  const userCanEdit = canEdit();
  const [factures, setFactures] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: '', type: '' });
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [filterType, setFilterType] = useState('');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [detailCell, setDetailCell] = useState(null); // { societeId, monthIndex }
  const [detailAdd, setDetailAdd] = useState({ montant: '', date: '' });
  const [detailEditing, setDetailEditing] = useState(null); // { id, montant, date }
  const monthsLabels = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];
  const scrollRef = useRef(null);
  const monthHeaderRefs = useRef([]); // refs vers les th des mois
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [centeredMonth, setCenteredMonth] = useState(null); // mois actuellement centré
  const [flashingMonth, setFlashingMonth] = useState(null); // mois à animer après clic
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [dupPreview, setDupPreview] = useState({ loading: false, source: null, target: null, error: '' });
  const [duplicateParams, setDuplicateParams] = useState(() => {
    const now = new Date();
    const currentIndex = now.getMonth(); // 0..11
    const prevIndex = (currentIndex + 11) % 12;
    const anneeSource = currentIndex === 0 ? now.getFullYear() - 1 : now.getFullYear();
    return {
      annee_source: anneeSource,
      mois_source: prevIndex, // 0-11 (UI) => +1 côté API
      annee_cible: now.getFullYear(),
      mois_cible: currentIndex, // 0-11 (UI) => +1 côté API
      forcer: false
    };
  });

  // Aperçu de duplication: rafraîchir quand la modale est ouverte et que les paramètres changent
  useEffect(() => {
    if (!showDuplicateModal) return;
    // Récupérer les IDs des sociétés filtrées à l'écran (calculer ici pour éviter la dépendance circulaire)
    const term = search.toLowerCase().trim();
    const filtered = societes.filter(s => {
      const matchesSearch = !term || (s.nom || '').toLowerCase().includes(term);
      const matchesType = !filterType || s.type === filterType;
      return matchesSearch && matchesType;
    });
    const societeIds = filtered.map(s => s.id);
    const params = {
      annee_source: duplicateParams.annee_source,
      mois_source: duplicateParams.mois_source + 1,
      annee_cible: duplicateParams.annee_cible,
      mois_cible: duplicateParams.mois_cible + 1,
      societes_ids: societeIds.join(',') // Envoyer en query string
    };
    setDupPreview(prev => ({ ...prev, loading: true, error: '' }));
    api.get('/factures/dupliquer-apercu', { params })
      .then(res => {
        setDupPreview({ loading: false, source: res.data?.source_count ?? 0, target: res.data?.target_count ?? 0, error: '' });
      })
      .catch(err => {
        const msg = err?.response?.data?.message || err?.response?.data?.error || err?.message || 'Erreur aperçu';
        setDupPreview({ loading: false, source: null, target: null, error: msg });
      });
  }, [showDuplicateModal, duplicateParams.annee_source, duplicateParams.mois_source, duplicateParams.annee_cible, duplicateParams.mois_cible, search, filterType, societes]);

  const updateScrollButtons = () => {
    const el = scrollRef.current;
    if (!el) return;
    const left = el.scrollLeft;
    const max = el.scrollWidth - el.clientWidth - 2; // petite marge
    setCanScrollLeft(left > 2);
    setCanScrollRight(left < max);
    
    // Déterminer le mois centré
    const viewCenter = left + el.clientWidth / 2;
    let closestMonth = 0;
    let minDistance = Infinity;
    monthHeaderRefs.current.forEach((th, idx) => {
      if (th) {
        const thCenter = th.offsetLeft + th.offsetWidth / 2;
        const distance = Math.abs(thCenter - viewCenter);
        if (distance < minDistance) {
          minDistance = distance;
          closestMonth = idx;
        }
      }
    });
    setCenteredMonth(closestMonth);
  };

  const scrollToStart = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ left: 0, behavior: 'smooth' });
      setTimeout(updateScrollButtons, 250);
    }
  };

  const handleKeyNavigation = (e) => {
    if (e.key === 'ArrowLeft' && canScrollLeft) {
      e.preventDefault();
      if (scrollRef.current) {
        const step = Math.round(scrollRef.current.clientWidth * 0.8);
        scrollRef.current.scrollTo({ left: Math.max(scrollRef.current.scrollLeft - step, 0), behavior: 'smooth' });
        setTimeout(updateScrollButtons, 250);
      }
    } else if (e.key === 'ArrowRight' && canScrollRight) {
      e.preventDefault();
      if (scrollRef.current) {
        const step = Math.round(scrollRef.current.clientWidth * 0.8);
        const maxLeft = scrollRef.current.scrollWidth - scrollRef.current.clientWidth;
        scrollRef.current.scrollTo({ left: Math.min(scrollRef.current.scrollLeft + step, maxLeft), behavior: 'smooth' });
        setTimeout(updateScrollButtons, 250);
      }
    }
  };

  // Scroll vers un mois spécifique
  const scrollToMonth = (monthIndex) => {
    if (!scrollRef.current) return;
    const table = scrollRef.current.querySelector('table');
    if (!table) return;
    const th = monthHeaderRefs.current[monthIndex];
    if (th && typeof th.offsetLeft === 'number') {
      const offset = th.offsetLeft - 120; // marge réduite avec colonnes plus étroites
      scrollRef.current.scrollTo({ left: Math.max(offset, 0), behavior: 'smooth' });
    } else {
      // fallback: scroll par pas
      const step = 180 * monthIndex;
      scrollRef.current.scrollTo({ left: step, behavior: 'smooth' });
    }
    // Animation flash
    setFlashingMonth(monthIndex);
    setTimeout(() => setFlashingMonth(null), 800);
    // Sauvegarder dans localStorage
    localStorage.setItem('assurrec_centered_month', monthIndex);
  };

  const goToPreviousMonth = () => {
    if (centeredMonth === null || centeredMonth <= 0) return;
    scrollToMonth(centeredMonth - 1);
  };

  const goToNextMonth = () => {
    if (centeredMonth === null || centeredMonth >= 11) return;
    scrollToMonth(centeredMonth + 1);
  };

  useEffect(() => {
    // Charger sociétés et factures
    const loadAll = async () => {
      setLoading(true);
      try {
        const [socRes, facRes] = await Promise.all([
          api.get('/societes'),
          api.get('/factures')
        ]);
        setSocietes(socRes.data || []);
        setFactures(facRes.data || []);
      } catch (err) {
        showToast('Erreur chargement données', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadAll();
    // Restaurer le mois centré depuis localStorage
    const saved = localStorage.getItem('assurrec_centered_month');
    if (saved !== null) {
      const idx = parseInt(saved, 10);
      if (!isNaN(idx) && idx >= 0 && idx < 12) {
        setTimeout(() => scrollToMonth(idx), 500);
      }
    }
  }, []);

  // Recharger uniquement les factures (utilisé après duplication)
  const fetchFactures = async () => {
    try {
      const res = await api.get('/factures');
      setFactures(res.data || []);
    } catch (err) {
      const msg = err?.response?.data?.error || err.message || 'Erreur lors du rafraîchissement des factures';
      showToast(msg, 'error');
    }
  };

  // Mettre à jour l'état des flèches après chargement et au resize
  useEffect(() => {
    updateScrollButtons();
    const handleResize = () => updateScrollButtons();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [factures, societes]);

  // Suggestions de recherche (comme sur la page Sociétés)
  useEffect(() => {
    const term = (search || '').toLowerCase().trim();
    if (!term) { setSuggestions([]); return; }
    const pool = societes.map(s => s.nom || '');
    const uniq = Array.from(new Set(pool.filter(v => v && v.toLowerCase().includes(term))));
    setSuggestions(uniq.slice(0, 8));
  }, [search, societes]);

  // Debug: logger les changements de showDuplicateModal
  // (nettoyé) Retrait du log debug showDuplicateModal
  // useEffect(() => {
  //   console.log('[DEBUG] showDuplicateModal changed:', showDuplicateModal);
  // }, [showDuplicateModal]);

  const showToast = (message, type = 'info', duration = 3000) => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: '' }), duration);
  };

  // Fonctions d'ajout/édition/suppression (facultatives pour plus tard)
  const handleAddForCell = async (societeId, year, monthIndex, montant) => {
    if (!montant || isNaN(montant) || parseFloat(montant) <= 0) {
      return showToast('Montant invalide', 'error');
    }
    try {
      const date = new Date(year, monthIndex, 1);
      const payload = {
        societe_id: societeId,
        montant: parseFloat(montant),
        date_facture: date.toISOString().slice(0, 10)
      };
      const res = await api.post('/factures', payload);
      const created = { id: res.data.insertedId, ...payload };
      setFactures(prev => [...prev, created]);
      showToast('Facture ajoutée', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur ajout';
      showToast('Erreur ajout : ' + msg, 'error', 5000);
    }
  };

  // (Éditeur inline retiré — on utilise désormais le modal de détails)

  // Détails cellule (modal)
  const openDetails = (societeId, monthIndex) => {
    setDetailCell({ societeId, monthIndex });
    // Pré-remplir la date d'ajout sur le 1er du mois sélectionné
    const d = new Date(selectedYear, monthIndex, 1);
    const iso = d.toISOString().slice(0, 10);
    setDetailAdd({ montant: '', date: iso });
    setDetailEditing(null);
  };
  const closeDetails = () => {
    setDetailCell(null);
    setDetailAdd({ montant: '', date: '' });
    setDetailEditing(null);
  };

  const getFacturesForCell = (societeId, year, monthIndex) => {
    return factures
      .filter(f => parseInt(f.societe_id) === parseInt(societeId) && f.date_facture)
      .filter(f => {
        const d = new Date(f.date_facture);
        return d.getFullYear() === year && d.getMonth() === monthIndex;
      })
      .sort((a,b) => new Date(a.date_facture) - new Date(b.date_facture));
  };

  const handleDeleteFacture = async (factureId) => {
    if (!window.confirm('Confirmer la suppression de cette facture ?')) return;
    try {
      await api.delete(`/factures/${factureId}`);
      setFactures(prev => prev.filter(f => f.id !== factureId));
      showToast('Facture supprimée', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur suppression';
      showToast('Erreur suppression : ' + msg, 'error', 5000);
    }
  };

  const handleUpdateFacture = async (factureId, newMontant, newDate) => {
    if (!newMontant || isNaN(newMontant) || parseFloat(newMontant) <= 0) {
      return showToast('Montant invalide', 'error');
    }
    try {
      const payload = { montant: parseFloat(newMontant), date_facture: newDate };
      await api.put(`/factures/${factureId}`, payload);
      setFactures(prev => prev.map(f => f.id === factureId ? { ...f, ...payload } : f));
      setDetailEditing(null);
      showToast('Facture mise à jour', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur mise à jour';
      showToast('Erreur mise à jour : ' + msg, 'error', 5000);
    }
  };

  const handleAddInDetails = async () => {
    if (!detailCell) return;
    const { societeId, monthIndex } = detailCell;
    if (!detailAdd.montant || isNaN(detailAdd.montant) || parseFloat(detailAdd.montant) <= 0) {
      return showToast('Montant invalide', 'error');
    }
  if (!window.confirm('Êtes-vous sûr de vouloir ajouter cette facture ?')) return;
    // S'assurer que la date reste dans le mois sélectionné
    let d = detailAdd.date ? new Date(detailAdd.date) : new Date(selectedYear, monthIndex, 1);
    if (d.getFullYear() !== selectedYear || d.getMonth() !== monthIndex) {
      d = new Date(selectedYear, monthIndex, Math.min(d.getDate() || 1, 28));
    }
    const iso = d.toISOString().slice(0, 10);
    try {
      const payload = { societe_id: societeId, montant: parseFloat(detailAdd.montant), date_facture: iso };
      const res = await api.post('/factures', payload);
      const created = { id: res.data.insertedId, ...payload };
      setFactures(prev => [...prev, created]);
      setDetailAdd({ montant: '', date: iso });
      showToast('Facture ajoutée', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur ajout';
      showToast('Erreur ajout : ' + msg, 'error', 5000);
    }
  };

  const getSocieteName = (societeId) => {
    const societe = societes.find(s => s.id === parseInt(societeId));
    return societe ? societe.nom : `ID ${societeId}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR');
  };

  const formatMontant = (montant) => {
    return new Intl.NumberFormat('fr-FR', { 
      minimumFractionDigits: 0,
      maximumFractionDigits: 2 
    }).format(montant);
  };

  const handleDuplicateFactures = async () => {
    try {
      // Récupérer les IDs des sociétés filtrées à l'écran
      const societeIds = societesFiltered.map(s => s.id);
      
      const response = await api.post('/factures/dupliquer-mois-precedent', {
        annee_source: duplicateParams.annee_source,
        mois_source: duplicateParams.mois_source + 1, // API attend 1-12
        annee_cible: duplicateParams.annee_cible,
        mois_cible: duplicateParams.mois_cible + 1, // API attend 1-12
        forcer: duplicateParams.forcer,
        societes_ids: societeIds // Uniquement les sociétés visibles à l'écran
      });
      
      showToast(response.data.message || 'Factures dupliquées avec succès', 'success');
      setShowDuplicateModal(false);
      fetchFactures(); // Recharger les factures
    } catch (error) {
      const status = error.response?.status;
      const msg = error.response?.data?.message || error.response?.data?.error || 'Erreur lors de la duplication';
      if (status === 404 && /Aucune facture/i.test(msg)) {
        // Aucune facture source: info, on laisse la modale ouverte pour ajuster
        showToast(msg, 'info');
      } else if (status === 409) {
        // Factures existent déjà cible: erreur mais modale reste ouverte
        showToast(msg, 'error');
      } else {
        showToast(msg, 'error');
        // garder la modale pour retenter
      }
    }
  };

  const societesFiltered = societes.filter(s => {
    const term = search.toLowerCase().trim();
    const matchesSearch = !term || (s.nom || '').toLowerCase().includes(term);
    const matchesType = !filterType || s.type === filterType;
    return matchesSearch && matchesType;
  });

  // Sums par société et par mois pour l'année sélectionnée
  const monthlySumsBySociete = (societeId) => {
    const sums = new Array(12).fill(0);
    factures.forEach(f => {
      if (parseInt(f.societe_id) === parseInt(societeId) && f.date_facture) {
        const d = new Date(f.date_facture);
        if (d.getFullYear() === selectedYear) {
          const m = d.getMonth();
          const val = parseFloat(f.montant || 0) || 0;
          sums[m] += val;
        }
      }
    });
    return sums;
  };

  const monthTotalAllSocietes = (monthIndex) => {
    let total = 0;
    societesFiltered.forEach(s => {
      const sums = monthlySumsBySociete(s.id);
      total += sums[monthIndex];
    });
    return total;
  };

  const annualTotalForSociete = (societeId) => {
    return monthlySumsBySociete(societeId).reduce((a,b) => a + b, 0);
  };

  const annualTotalAllSocietes = () => {
    return Array.from({length:12}, (_,i)=>monthTotalAllSocietes(i)).reduce((a,b)=>a+b,0);
  };

  // Vérifier si le bouton d'ouverture de modale doit être activé (respecte l'ordre chronologique)
  const isDuplicateButtonEnabled = () => {
    const { annee_source, mois_source, annee_cible, mois_cible } = duplicateParams;
    return annee_source < annee_cible || (annee_source === annee_cible && mois_source < mois_cible);
  };

  const duplicateButtonDisabled = !isDuplicateButtonEnabled();

  // Bouton "Dupliquer" DANS la modale: autoriser si périodes valides et pas en chargement.
  // Si l'aperçu échoue (serveur hors ligne, erreur SQL, etc.), on laisse l'utilisateur tenter la duplication
  // car le backend fera les validations (et on affichera le message retourné).
  const canSubmitDuplication = () => {
    const { annee_source, mois_source, annee_cible, mois_cible } = duplicateParams;
    const validPeriods = [annee_source, annee_cible].every(Number.isInteger) &&
                         [mois_source, mois_cible].every(Number.isInteger) &&
                         mois_source >= 0 && mois_source <= 11 &&
                         mois_cible >= 0 && mois_cible <= 11;
    const sourceBeforeTarget = annee_source < annee_cible || (annee_source === annee_cible && mois_source < mois_cible);
    if (!validPeriods || !sourceBeforeTarget) return false;
    if (dupPreview.loading) return false;
    // Autoriser la tentative même si l'aperçu indique 0 source: le backend retournera un message explicite.
    return true;
  };

  return (
    <div className="space-y-4">
      {/* Toast notification */}
      {toast.show && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded shadow-lg ${
          toast.type === 'success' ? 'bg-green-500' : toast.type === 'error' ? 'bg-red-500' : 'bg-blue-500'
        } text-white`}>
          {toast.message}
        </div>
      )}

      <div className="flex items-center justify-between">
  <div className="flex gap-2 mb-2">
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            onClick={() => navigate('/dashboard/paiements')}
          >Voir les paiements</button>
          {userCanEdit && (
            <button
              type="button"
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              onClick={() => setShowDuplicateModal(true)}
              disabled={duplicateButtonDisabled}
            >
              Dupliquer mois précédent
            </button>
          )}
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Factures par mois</h2>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setSelectedYear(y => y - 1)}
              className="px-2 py-1 border rounded hover:bg-gray-100"
              aria-label="Année précédente"
            >⟨</button>
            <span className="min-w-[90px] text-center font-semibold">{selectedYear}</span>
            <button
              onClick={() => setSelectedYear(y => y + 1)}
              className="px-2 py-1 border rounded hover:bg-gray-100"
              aria-label="Année suivante"
            >⟩</button>
          </div>
          <div className="relative w-full max-w-md">
            <div className="flex items-center gap-1">
              <input
                className="border px-2 py-1 w-full"
                type="text"
                placeholder="Rechercher une société..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="px-2 py-1 border rounded hover:bg-gray-100 text-gray-600"
                  title="Effacer la recherche"
                >✕</button>
              )}
            </div>
            {searchFocused && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 bg-white border rounded shadow max-h-60 overflow-auto z-30">
                {suggestions.map((sug, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="w-full text-left px-3 py-2 hover:bg-gray-100 text-sm"
                    onMouseDown={(e) => { e.preventDefault(); }}
                    onClick={() => { setSearch(sug); setSearchFocused(false); }}
                  >{sug}</button>
                ))}
              </div>
            )}
          </div>
          <select
            className="border px-2 py-1 text-sm"
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
          >
            <option value="">Type (tous)</option>
            <option value="CORPORATE">CORPORATE</option>
            <option value="TRESOR">TRESOR</option>
            <option value="SS">SS</option>
            <option value="EPN">EPN</option>
          </select>
        </div>
      </div>


      {/* Barre de navigation des mois */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-gray-500">Aller au mois:</span>
        <div className="flex flex-wrap gap-1">
          {monthsLabels.map((m, idx) => (
            <button
              key={m}
              type="button"
              onClick={() => scrollToMonth(idx)}
              className={`px-2 py-1 text-xs border rounded transition ${
                centeredMonth === idx 
                  ? 'bg-blue-600 text-white border-blue-600 font-semibold' 
                  : 'hover:bg-gray-100'
              }`}
              title={`Aller à ${m}`}
            >{m}</button>
          ))}
        </div>
        {canScrollLeft && (
          <button
            type="button"
            onClick={scrollToStart}
            className="ml-auto px-3 py-1 text-xs border rounded bg-blue-50 text-blue-700 hover:bg-blue-100 transition"
            title="Retour au début"
          >↶ Retour au début</button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-8 text-gray-500">Chargement...</div>
      ) : (
        <div
          ref={scrollRef}
          className="bg-white shadow rounded-lg overflow-x-auto relative group"
          tabIndex={0}
          onKeyDown={handleKeyNavigation}
          onWheel={(e) => {
            // Permet de scroller horizontalement avec la molette sans aller chercher la barre
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && scrollRef.current) {
              scrollRef.current.scrollLeft += e.deltaY;
              // Empêche le scroll vertical de la page quand on est sur le tableau
              e.preventDefault();
              updateScrollButtons();
            }
          }}
          onScroll={updateScrollButtons}
        >
          {/* Boutons de navigation horizontale */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-white via-white/70 to-transparent opacity-0 group-hover:opacity-100 transition" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white via-white/70 to-transparent opacity-0 group-hover:opacity-100 transition" />
          <button
            type="button"
            aria-label="Scroll gauche"
            disabled={!canScrollLeft}
            onClick={() => {
              if (scrollRef.current) {
                const step = Math.round(scrollRef.current.clientWidth * 0.8);
                scrollRef.current.scrollTo({ left: Math.max(scrollRef.current.scrollLeft - step, 0), behavior: 'smooth' });
                setTimeout(updateScrollButtons, 250);
              }
            }}
            className={`hidden md:flex items-center justify-center absolute top-1/2 -translate-y-1/2 left-2 z-30 h-9 w-9 rounded-full border shadow transition pointer-events-auto ${canScrollLeft ? 'bg-white/90 hover:bg-white text-gray-700' : 'bg-white/60 text-gray-300 cursor-not-allowed'}`}
          >⟨</button>
          <button
            type="button"
            aria-label="Scroll droite"
            disabled={!canScrollRight}
            onClick={() => {
              if (scrollRef.current) {
                const step = Math.round(scrollRef.current.clientWidth * 0.8);
                const maxLeft = scrollRef.current.scrollWidth - scrollRef.current.clientWidth;
                scrollRef.current.scrollTo({ left: Math.min(scrollRef.current.scrollLeft + step, maxLeft), behavior: 'smooth' });
                setTimeout(updateScrollButtons, 250);
              }
            }}
            className={`hidden md:flex items-center justify-center absolute top-1/2 -translate-y-1/2 right-2 z-30 h-9 w-9 rounded-full border shadow transition pointer-events-auto ${canScrollRight ? 'bg-white/90 hover:bg-white text-gray-700' : 'bg-white/60 text-gray-300 cursor-not-allowed'}`}
          >⟩</button>
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider sticky top-0 left-0 bg-gray-50 z-30 w-[220px] min-w-[220px] max-w-[220px]">Société</th>
                {monthsLabels.map((m,idx) => (
                  <th
                    key={m}
                    ref={el => monthHeaderRefs.current[idx] = el}
                    className={`px-2 py-2 text-right text-xs font-medium uppercase tracking-wider sticky top-0 z-20 transition w-[88px] min-w-[88px] max-w-[88px] ${
                      centeredMonth === idx
                        ? 'bg-blue-100 text-blue-800 font-bold'
                        : 'bg-gray-50 text-gray-500'
                    } ${
                      flashingMonth === idx
                        ? 'animate-pulse bg-yellow-200'
                        : ''
                    }`}
                  >{m}</th>
                ))}
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-700 uppercase tracking-wider sticky top-0 bg-gray-50 z-20">Total annuel</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {societesFiltered.map(s => {
                const sums = monthlySumsBySociete(s.id);
                const total = sums.reduce((a,b)=>a+b,0);
                return (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2 text-sm font-medium text-gray-900 sticky left-0 bg-white z-10 w-[220px] min-w-[220px] max-w-[220px]">
                      <span
                        title={`${s.nom} — Total annuel: ${new Intl.NumberFormat('fr-FR').format(total)} FCFA`}
                        className="block overflow-hidden text-ellipsis whitespace-nowrap cursor-help"
                      >{s.nom}</span>
                    </td>
                    {sums.map((val, idx) => (
                      <td
                        key={idx}
                        className="px-2 py-1 whitespace-nowrap text-xs text-right text-gray-700 w-[88px] min-w-[88px] max-w-[88px]"
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{val ? new Intl.NumberFormat('fr-FR').format(val) : '0'}</span>
                          <button
                            type="button"
                            title={`Détails ${monthsLabels[idx]} ${selectedYear}`}
                            className="px-1 py-0.5 rounded border border-blue-500 text-blue-600 hover:bg-blue-50 text-[10px]"
                            onClick={() => openDetails(s.id, idx)}
                          >…</button>
                        </div>
                      </td>
                    ))}
                    <td className="px-4 py-2 whitespace-nowrap text-sm text-right font-semibold text-gray-900">{new Intl.NumberFormat('fr-FR').format(total)}</td>
                  </tr>
                );
              })}
              {societesFiltered.length === 0 && (
                <tr>
                  <td colSpan={14} className="px-6 py-8 text-center text-gray-500">Aucune société trouvée</td>
                </tr>
              )}
            </tbody>
            {societesFiltered.length > 0 && (
              <tfoot className="bg-gray-50 border-t">
                <tr>
                  <td className="px-4 py-3 text-sm font-semibold text-gray-900 sticky left-0 bg-gray-50 z-10 w-[220px] min-w-[220px] max-w-[220px]">
                    {`Totaux${filterType ? ` (${filterType})` : ''}`}
                  </td>
                  {Array.from({length:12}, (_,i)=> (
                    <td key={i} className="px-2 py-2 text-right text-xs font-semibold text-gray-900 w-[88px] min-w-[88px] max-w-[88px]">
                      {new Intl.NumberFormat('fr-FR').format(monthTotalAllSocietes(i))}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right text-sm font-bold text-gray-900">
                    {new Intl.NumberFormat('fr-FR').format(annualTotalAllSocietes())}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {/* Modal Détails */}
      {detailCell && (() => {
        const currentSocietesFiltered = societes.filter(s => {
          const term = search.toLowerCase().trim();
          const matchesSearch = !term || (s.nom || '').toLowerCase().includes(term);
          const matchesType = !filterType || s.type === filterType;
          return matchesSearch && matchesType;
        });
  const currentIndex = detailCell ? currentSocietesFiltered.findIndex(s => s.id === detailCell.societeId) : -1;
  const canPrevious = currentIndex > 0;
  const canNext = currentIndex >=0 && currentIndex < currentSocietesFiltered.length - 1;
        
        const goToPrevious = () => {
          if (canPrevious && detailCell) {
            openDetails(currentSocietesFiltered[currentIndex - 1].id, detailCell.monthIndex);
          }
        };
        
        const goToNext = () => {
          if (canNext && detailCell) {
            openDetails(currentSocietesFiltered[currentIndex + 1].id, detailCell.monthIndex);
          }
        };
        
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/40" onClick={closeDetails} />
            <div className="relative bg-white rounded-lg shadow-lg w-full max-w-3xl mx-4">
              <div className="flex items-center justify-between px-4 py-3 border-b">
                <div className="flex items-center gap-3 flex-1">
                  <button
                    onClick={goToPrevious}
                    disabled={!canPrevious}
                    className={`p-1.5 rounded-lg transition-colors ${
                      canPrevious 
                        ? 'bg-blue-100 text-blue-600 hover:bg-blue-200' 
                        : 'bg-gray-100 text-gray-300 cursor-not-allowed'
                    }`}
                    title="Société précédente"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold">Détails des factures</h3>
                    <p className="text-sm text-gray-600">
                      {detailCell ? getSocieteName(detailCell.societeId) : ''} — {detailCell ? ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'][detailCell.monthIndex] : ''} {selectedYear}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Société {currentIndex + 1} / {currentSocietesFiltered.length}
                    </p>
                  </div>
                  
                  <button
                    onClick={goToNext}
                    disabled={!canNext}
                    className={`p-1.5 rounded-lg transition-colors ${
                      canNext 
                        ? 'bg-blue-100 text-blue-600 hover:bg-blue-200' 
                        : 'bg-gray-100 text-gray-300 cursor-not-allowed'
                    }`}
                    title="Société suivante"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
                
                <button onClick={closeDetails} className="ml-3 text-gray-500 hover:text-gray-700">✕</button>
              </div>
            {/* Sélecteur de mois */}
            <div className="px-4 py-2 border-b flex flex-wrap gap-2 text-xs">
              {monthsLabels.map((m,idx)=>(
                <button
                  key={m}
                  onClick={()=>openDetails(detailCell.societeId, idx)}
                  className={`px-2 py-1 rounded border ${detailCell.monthIndex===idx?'bg-blue-600 text-white border-blue-600':'hover:bg-gray-100'}`}
                >{m}</button>
              ))}
            </div>

            <div className="p-4 max-h-[70vh] overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500">
                    <th className="py-2">Date</th>
                    <th className="py-2 text-right">Montant</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {getFacturesForCell(detailCell.societeId, selectedYear, detailCell.monthIndex).map(f => {
                    const isRowEditing = detailEditing?.id === f.id;
                    const start = new Date(selectedYear, detailCell.monthIndex, 1).toISOString().slice(0,10);
                    const end = new Date(selectedYear, detailCell.monthIndex + 1, 0).toISOString().slice(0,10);
                    return (
                      <tr key={f.id} className="border-t">
                        <td className="py-2">
                          {isRowEditing ? (
                            <input
                              type="date"
                              value={detailEditing.date}
                              min={start}
                              max={end}
                              onChange={e => setDetailEditing(prev => ({ ...prev, date: e.target.value }))}
                              className="border border-gray-300 rounded px-2 py-1 text-sm"
                            />
                          ) : (
                            formatDate(f.date_facture)
                          )}
                        </td>
                        <td className="py-2 text-right">
                          {isRowEditing ? (
                            <input
                              type="number"
                              step="0.01"
                              value={detailEditing.montant}
                              onChange={e => setDetailEditing(prev => ({ ...prev, montant: e.target.value }))}
                              className="w-28 border border-gray-300 rounded px-2 py-1 text-sm text-right"
                            />
                          ) : (
                            new Intl.NumberFormat('fr-FR').format(f.montant)
                          )}
                        </td>
                        <td className="py-2 text-right space-x-2">
                          {isRowEditing ? (
                            <>
                              <button
                                className="text-green-600 hover:text-green-800"
                                onClick={() => handleUpdateFacture(f.id, detailEditing.montant, detailEditing.date)}
                              >Enregistrer</button>
                              <button
                                className="text-gray-500 hover:text-gray-700"
                                onClick={() => setDetailEditing(null)}
                              >Annuler</button>
                            </>
                          ) : (
                            <>
                              {userCanEdit && (
                                <>
                                  <button
                                    className="px-2 py-1 rounded bg-yellow-500 text-white hover:bg-yellow-600"
                                    onClick={() => setDetailEditing({ id: f.id, montant: f.montant, date: new Date(f.date_facture).toISOString().slice(0,10) })}
                                  >Modifier</button>
                                  <button
                                    className="px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700"
                                    onClick={() => handleDeleteFacture(f.id)}
                                  >Supprimer</button>
                                </>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {/* Ajout */}
                  {userCanEdit && (
                    <tr className="border-t bg-gray-50">
                      <td className="py-2">
                        {(() => {
                          const start = new Date(selectedYear, detailCell.monthIndex, 1).toISOString().slice(0,10);
                          const end = new Date(selectedYear, detailCell.monthIndex + 1, 0).toISOString().slice(0,10);
                          return (
                            <input
                              type="date"
                              value={detailAdd.date}
                              min={start}
                              max={end}
                              onChange={e => setDetailAdd(prev => ({ ...prev, date: e.target.value }))}
                              className="border border-gray-300 rounded px-2 py-1 text-sm"
                            />
                          );
                        })()}

        
                      </td>
                      <td className="py-2 text-right">
                        <input
                          type="number"
                          step="0.01"
                          value={detailAdd.montant}
                          onChange={e => setDetailAdd(prev => ({ ...prev, montant: e.target.value }))}
                          className="w-28 border border-gray-300 rounded px-2 py-1 text-sm text-right"
                          placeholder="Montant"
                        />
                      </td>
                      <td className="py-2 text-right">
                        <button
                          className="px-3 py-1 rounded bg-blue-600 text-white hover:bg-blue-700"
                          onClick={handleAddInDetails}
                        >Ajouter</button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t flex items-center justify-end gap-3">
              <button
                onClick={() => {
                  closeDetails();
                  window.location.href = '/dashboard/paiements';
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >Aller aux paiements</button>
              <button onClick={closeDetails} className="px-4 py-2 border rounded hover:bg-gray-50">Fermer</button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Bandeau debug retiré */}

      {/* Modal de duplication (portail global) */}
      <Modal isOpen={showDuplicateModal} onClose={() => setShowDuplicateModal(false)}>
        <h3 className="text-xl font-bold mb-4">Dupliquer les factures</h3>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Mois source</label>
              <select
                value={duplicateParams.mois_source}
                onChange={(e) => setDuplicateParams({ ...duplicateParams, mois_source: parseInt(e.target.value) })}
                className="w-full border rounded px-3 py-2"
              >
                {monthsLabels.map((label, idx) => (
                  <option key={idx} value={idx}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Année source</label>
              <input
                type="number"
                value={duplicateParams.annee_source}
                onChange={(e) => setDuplicateParams({ ...duplicateParams, annee_source: parseInt(e.target.value) })}
                className="w-full border rounded px-3 py-2"
              />
            </div>
          </div>

          <div className="flex items-center justify-center text-gray-500">
            <span className="text-2xl">↓</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Mois cible</label>
              <select
                value={duplicateParams.mois_cible}
                onChange={(e) => setDuplicateParams({ ...duplicateParams, mois_cible: parseInt(e.target.value) })}
                className="w-full border rounded px-3 py-2"
              >
                {monthsLabels.map((label, idx) => (
                  <option key={idx} value={idx}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Année cible</label>
              <input
                type="number"
                value={duplicateParams.annee_cible}
                onChange={(e) => setDuplicateParams({ ...duplicateParams, annee_cible: parseInt(e.target.value) })}
                className="w-full border rounded px-3 py-2"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 mt-2">
            <input
              id="forcer-duplication"
              type="checkbox"
              checked={duplicateParams.forcer}
              onChange={(e) => setDuplicateParams({ ...duplicateParams, forcer: e.target.checked })}
              className="h-4 w-4 border-gray-300 rounded"
            />
            <label htmlFor="forcer-duplication" className="text-sm text-gray-700">
              Forcer la duplication si des factures existent déjà sur le mois cible
            </label>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded p-3 text-sm">
            <p className="font-medium text-blue-800">
              Cette action copiera toutes les factures de <span className="font-bold">{monthsLabels[duplicateParams.mois_source]} {duplicateParams.annee_source}</span> vers <span className="font-bold">{monthsLabels[duplicateParams.mois_cible]} {duplicateParams.annee_cible}</span>.
            </p>
            <p className="mt-1 text-blue-700">
              {duplicateParams.forcer ? 'Mode forçage activé: le mois cible sera remplacé par les factures du mois source (les factures existantes du mois cible seront supprimées).' : 'Si le mois cible contient déjà des factures, la duplication sera bloquée (cochez "Forcer" pour passer outre).'}
            </p>
            <div className="mt-2">
              {dupPreview.loading && (
                <p className="text-blue-600">Aperçu en cours…</p>
              )}
              {!dupPreview.loading && dupPreview.error && (
                <>
                  <p className="text-red-600">{dupPreview.error}</p>
                  <p className="text-amber-700 mt-1">L'aperçu est indisponible mais vous pouvez tenter la duplication. Le serveur validera et affichera un message précis.</p>
                </>
              )}
              {!dupPreview.loading && !dupPreview.error && (
                <>
                  <p className="text-blue-800">
                    Aperçu: <span className="font-semibold">{dupPreview.source}</span> facture(s) source seront copiées.
                  </p>
                  <p className={dupPreview.target > 0 && !duplicateParams.forcer ? 'text-amber-700' : 'text-blue-700'}>
                    Déjà présentes dans le mois cible: <span className="font-semibold">{dupPreview.target}</span>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={() => setShowDuplicateModal(false)}
            className="flex-1 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
          >
            Annuler
          </button>
          <button
            onClick={handleDuplicateFactures}
            disabled={!canSubmitDuplication()}
            className={`flex-1 px-4 py-2 rounded text-white ${!canSubmitDuplication() ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'}`}
          >
            Dupliquer
          </button>
        </div>
      </Modal>
    </div>
  );
}




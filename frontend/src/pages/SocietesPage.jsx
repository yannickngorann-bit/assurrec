import React, { useEffect, useState, useRef } from 'react';
import api from '../services/api';
import { useSearchParams } from 'react-router-dom';
import { canEdit } from '../utils/auth';

export default function SocietesPage() {
  const userCanEdit = canEdit();
  const [searchParams, setSearchParams] = useSearchParams();
  const [societes, setSocietes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ nom: '', type: '', Voucher: '', nomInterlo: '', contactInterlo: '', fonction: '' });
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ nom: '', type: '', Voucher: '' });
  const typeOptions = ["CORPORATE", "TRESOR", "SS", "EPN", "IND"];
  const [search, setSearch] = useState("");
  const [searchField, setSearchField] = useState('all'); // all | nom | type | Voucher
  const [suggestions, setSuggestions] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const lastScrollRef = useRef(0);
  const [toast, setToast] = useState({ visible: false, type: 'success', message: '' });
  const [selectedIds, setSelectedIds] = useState([]); // multi-sélection
  const [bulkType, setBulkType] = useState('');
  const [openDetails, setOpenDetails] = useState({}); // { [societeId]: bool }
  const [interlocuteursMap, setInterlocuteursMap] = useState({}); // { [societeId]: [ {id, nom, contact, fonction} ] }
  const [newInterlocuteur, setNewInterlocuteur] = useState({}); // { [societeId]: { nom:'', contact:'', fonction:'' } }
  const [editingInterlocuteur, setEditingInterlocuteur] = useState({}); // { [interlocuteurId]: { nom, contact, fonction, societe_id } }
  const TYPE_LIST = ["CORPORATE", "TRESOR", "SS", "EPN", "IND"];
  const initType = (() => {
    const t = searchParams.get('type');
    return TYPE_LIST.includes(t || '') ? t : '';
  })();
  const [activeTypeTab, setActiveTypeTab] = useState(initType);

  const isValidPhone = (val) => {
    const digits = (val || '').toString().replace(/[^0-9]/g, '');
    return digits.length === 0 || (digits.length >= 8 && digits.length <= 15);
  };

  const showToast = (message, type = 'success', delay = 3000) => {
    setToast({ visible: true, type, message });
    setTimeout(() => {
      setToast(t => ({ ...t, visible: false }));
    }, delay);
  };

  useEffect(() => {
    fetchSocietes();
  }, []);

  // Synchroniser l'onglet actif avec l'URL quand il change
  useEffect(() => {
    if (activeTypeTab) {
      setSearchParams({ type: activeTypeTab });
    } else {
      setSearchParams({});
    }
  }, [activeTypeTab, setSearchParams]);

  // Recalculer les suggestions quand le critère ou le champ changent
  useEffect(() => {
    computeSuggestions(search);
  }, [search, searchField, societes, activeTypeTab]);

  const fetchSocietes = async () => {
    setLoading(true);
    try {
      const res = await api.get('/societes');
      setSocietes(res.data);
      setError(null);
    } catch (err) {
      setError('Erreur chargement sociétés');
    }
    setLoading(false);
  };

  const [confirmDelete, setConfirmDelete] = useState({ open: false, id: null, nom: '' });

  const askDelete = (soc) => {
    setConfirmDelete({ open: true, id: soc.id, nom: soc.nom || '' });
  };

  const cancelDelete = () => setConfirmDelete({ open: false, id: null, nom: '' });

  const handleDelete = async () => {
    if (!confirmDelete.id) return;
    try {
      await api.delete(`/societes/${confirmDelete.id}`);
      setSocietes(societes.filter(s => s.id !== confirmDelete.id));
      showToast('Société supprimée', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur suppression';
      showToast('Erreur suppression : ' + msg, 'error', 5000);
    } finally {
      cancelDelete();
    }
  };

  const handleEdit = (soc) => {
    setEditingId(soc.id);
    setEditForm({ nom: soc.nom, type: soc.type || '', Voucher: soc.Voucher || '' });
  };

  const handleEditCancel = () => {
    setEditingId(null);
    setEditForm({ nom: '', type: '', Voucher: '' });
  };

  const handleEditSave = async (id) => {
    if (!editForm.nom) return alert('Nom obligatoire');
    
    // Validation du Voucher : doit être un nombre entier ou 'XXX'
    let voucherValue;
    if (editForm.Voucher === 'XXX' || editForm.Voucher === 'xxx') {
      voucherValue = 'XXX';
    } else {
      voucherValue = editForm.Voucher ? parseInt(editForm.Voucher, 10) : 0;
      if (isNaN(voucherValue) || voucherValue < 0) {
        showToast('Le champ Voucher doit être un nombre entier valide ou "XXX"', 'error');
        return;
      }
    }
    
    // Mémoriser la position de scroll pour éviter le saut
    lastScrollRef.current = window.scrollY;
    // Forcer le type à une valeur valide
    const typeOptionsClean = ["CORPORATE", "TRESOR", "SS", "EPN", "IND"];
    let typeClean = (editForm.type || '').toString().trim().substring(0, 100);
    if (!typeOptionsClean.includes(typeClean)) typeClean = typeOptionsClean[0];
    const dataToSend = { ...editForm, type: typeClean, Voucher: voucherValue };
    try {
      await api.put(`/societes/${id}`, dataToSend);
      setSocietes(societes.map(s => s.id === id ? { ...s, ...dataToSend } : s));
      setEditingId(null);
      setEditForm({ nom: '', type: '', Voucher: '' });
      // Restaurer le scroll et recentrer la ligne modifiée
      setTimeout(() => {
        window.scrollTo(0, lastScrollRef.current);
        const rowEl = document.getElementById(`soc-row-${id}`);
        if (rowEl) rowEl.scrollIntoView({ block: 'center' });
      }, 0);
      showToast('Modification enregistrée', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur modification';
      showToast('Erreur modification : ' + msg, 'error', 5000);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.nom) return alert('Nom obligatoire');
    if (!isValidPhone(form.contactInterlo)) {
      showToast('Format téléphone interlocuteur invalide (8-15 chiffres)', 'error');
      return;
    }
    
    // Validation du Voucher : doit être un nombre entier ou 'XXX'
    let voucherValue;
    if (form.Voucher === 'XXX' || form.Voucher === 'xxx') {
      voucherValue = 'XXX';
    } else {
      voucherValue = form.Voucher ? parseInt(form.Voucher, 10) : 0;
      if (isNaN(voucherValue) || voucherValue < 0) {
        showToast('Le champ Voucher doit être un nombre entier valide ou "XXX"', 'error');
        return;
      }
    }
    
    try {
      const dataToSend = {
        ...form,
        Voucher: voucherValue
      };
      const res = await api.post('/societes', dataToSend);
      setSocietes([...societes, { ...dataToSend, id: res.data.insertedId }]);
      setForm({ nom: '', type: '', Voucher: '', nomInterlo: '', contactInterlo: '', fonction: '' });
      setAdding(false);
      showToast('Société ajoutée avec succès', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur ajout';
      showToast('Erreur ajout : ' + msg, 'error', 5000);
    }
  };

  // --- Gestion multi-interlocuteurs ---
  const loadInterlocuteurs = async (societeId) => {
    try {
      const res = await api.get(`/interlocuteurs/by-societe/${societeId}`);
      setInterlocuteursMap(prev => ({ ...prev, [societeId]: res.data }));
    } catch (err) {
      showToast('Erreur chargement interlocuteurs', 'error');
    }
  };

  const toggleDetails = async (soc) => {
    const currentlyOpen = !!openDetails[soc.id];
    setOpenDetails(prev => ({ ...prev, [soc.id]: !currentlyOpen }));
    if (!currentlyOpen && !interlocuteursMap[soc.id]) {
      await loadInterlocuteurs(soc.id);
    }
  setNewInterlocuteur(prev => prev[soc.id] ? prev : { ...prev, [soc.id]: { nom: '', contact: '', fonction: '' } });
  };

  const handleNewInterChange = (socId, field, value) => {
    setNewInterlocuteur(prev => ({ ...prev, [socId]: { ...prev[socId], [field]: value } }));
  };

  const addInterlocuteur = async (socId) => {
    const data = newInterlocuteur[socId] || { nom: '', contact: '', fonction: '' };
    if (!data.nom) return showToast('Nom interlocuteur requis', 'error');
    if (data.contact && !isValidPhone(data.contact)) return showToast('Téléphone invalide', 'error');
    try {
      const f = (data.fonction || '').trim().slice(0, 100);
      const res = await api.post('/interlocuteurs', { societe_id: socId, nom: data.nom, contact: data.contact, fonction: f });
      const newItem = { id: res.data.insertedId, societe_id: socId, nom: data.nom, contact: data.contact, fonction: f };
      setInterlocuteursMap(prev => ({ ...prev, [socId]: [newItem, ...(prev[socId]||[])] }));
      setNewInterlocuteur(prev => ({ ...prev, [socId]: { nom: '', contact: '', fonction: '' } }));
      showToast('Interlocuteur ajouté', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur ajout interlocuteur';
      showToast('Erreur ajout : ' + msg, 'error');
    }
  };

  const startEditInterlocuteur = (inter) => {
    setEditingInterlocuteur(prev => ({ ...prev, [inter.id]: { societe_id: inter.societe_id, nom: inter.nom, contact: inter.contact || '', fonction: inter.fonction || '' } }));
  };

  const changeEditInterlocuteur = (id, field, value) => {
    setEditingInterlocuteur(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  };

  const saveEditInterlocuteur = async (id) => {
    const data = editingInterlocuteur[id];
    if (!data?.nom) return showToast('Nom requis', 'error');
    if (data.contact && !isValidPhone(data.contact)) return showToast('Téléphone invalide', 'error');
    try {
      const f = (data.fonction || '').trim().slice(0, 100);
      await api.put(`/interlocuteurs/${id}`, { nom: data.nom, contact: data.contact, fonction: f });
      setInterlocuteursMap(prev => {
        const socId = data.societe_id;
        const arr = prev[socId] || [];
        return { ...prev, [socId]: arr.map(it => it.id === id ? { ...it, nom: data.nom, contact: data.contact, fonction: f } : it) };
      });
      setEditingInterlocuteur(prev => { const copy = { ...prev }; delete copy[id]; return copy; });
      showToast('Interlocuteur modifié', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur modification interlocuteur';
      showToast('Erreur modification : ' + msg, 'error');
    }
  };

  const cancelEditInterlocuteur = (id) => {
    setEditingInterlocuteur(prev => { const copy = { ...prev }; delete copy[id]; return copy; });
  };

  const deleteInterlocuteur = async (inter) => {
    try {
      await api.delete(`/interlocuteurs/${inter.id}`);
      setInterlocuteursMap(prev => {
        const arr = prev[inter.societe_id] || [];
        return { ...prev, [inter.societe_id]: arr.filter(i => i.id !== inter.id) };
      });
      showToast('Interlocuteur supprimé', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur suppression interlocuteur';
      showToast('Erreur suppression : ' + msg, 'error');
    }
  };

  // Gestion sélection multiple
  const toggleSelect = (id) => {
    setSelectedIds(sel => sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]);
  };

  const selectAllVisible = () => {
    const ids = societesFiltered.map(s => s.id);
    setSelectedIds(ids);
  };

  const clearSelection = () => setSelectedIds([]);

  const applyBulkType = async () => {
    if (!bulkType) return showToast('Choisir un type pour la modification groupée', 'error');
    if (selectedIds.length === 0) return showToast('Sélection vide', 'error');
    try {
      const promises = selectedIds.map(id => api.put(`/societes/${id}`, { type: bulkType }));
      await Promise.all(promises);
      setSocietes(prev => prev.map(s => selectedIds.includes(s.id) ? { ...s, type: bulkType } : s));
      showToast(`Type mis à jour pour ${selectedIds.length} société(s)`, 'success');
      setBulkType('');
      clearSelection();
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur modification groupée';
      showToast('Erreur groupée : ' + msg, 'error', 5000);
    }
  };

  // Suggestions selon le champ choisi
  const computeSuggestions = (value) => {
    const term = (value || '').toLowerCase().trim();
    if (!term) { setSuggestions([]); return; }
    const base = activeTypeTab ? societes.filter(s => s.type === activeTypeTab) : societes;
    let pool = [];
    if (searchField === 'nom') {
      pool = base.map(s => s.nom || '');
    } else if (searchField === 'type') {
      pool = base.map(s => s.type || '');
    } else if (searchField === 'Voucher') {
      pool = base.map(s => (s.Voucher ?? '').toString());
    } else { // all
      pool = [
        ...base.map(s => s.nom || ''),
        ...base.map(s => s.type || ''),
        ...base.map(s => (s.Voucher ?? '').toString()),
      ];
    }
    const uniq = Array.from(new Set(pool.filter(v => v && v.toLowerCase().includes(term))));
    setSuggestions(uniq.slice(0, 8));
  };

  // Filtrage sociétés selon la recherche et le champ sélectionné
  const societesBase = activeTypeTab ? societes.filter(s => s.type === activeTypeTab) : societes;
  const societesFiltered = societesBase.filter(s => {
    const term = search.toLowerCase().trim();
    if (!term) return true;
    const nom = (s.nom || '').toLowerCase();
    const typ = (s.type || '').toLowerCase();
    const vou = ((s.Voucher ?? '') + '').toLowerCase();
    if (searchField === 'nom') return nom.includes(term);
    if (searchField === 'type') return typ.includes(term);
    if (searchField === 'Voucher') return vou.includes(term);
    return nom.includes(term) || typ.includes(term) || vou.includes(term);
  });

  return (
    <div className="p-4">
      {toast.visible && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-2 rounded shadow text-sm font-medium transition-opacity duration-300 ${toast.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>{toast.message}</div>
      )}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-xl font-bold">Liste des sociétés</h2>
        {userCanEdit && !adding && (
          <button
            className="bg-green-600 hover:bg-green-700 transition-colors text-white px-4 py-2 rounded shadow"
            onClick={() => setAdding(true)}
          >+ Ajouter une société</button>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        {typeOptions.map(t => {
          const count = societes.filter(s => s.type === t).length;
          return (
            <div key={t} className="bg-white border rounded p-3 shadow-sm">
              <p className="text-xs text-gray-500">{t}</p>
              <p className="text-lg font-semibold">{count}</p>
            </div>
          );
        })}
        <div className="bg-white border rounded p-3 shadow-sm">
          <p className="text-xs text-gray-500">TOTAL</p>
          <p className="text-lg font-semibold">{societes.length}</p>
        </div>
      </div>
      {/* Onglets par TYPE (pages) */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {[{label:'Tous', value:''}, ...TYPE_LIST.map(t=>({label:t, value:t}))].map(tab => {
          const isActive = activeTypeTab === tab.value;
          const count = tab.value ? societes.filter(s => s.type === tab.value).length : societes.length;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setActiveTypeTab(tab.value)}
              className={`px-3 py-1.5 rounded-full border text-sm transition ${isActive ? 'bg-blue-600 text-white border-blue-600' : 'bg-white hover:bg-gray-100 text-gray-700'}`}
              title={tab.value ? `Afficher les sociétés de type ${tab.label}` : 'Afficher toutes les sociétés'}
            >{tab.label} ({count})</button>
          );
        })}
      </div>
      {userCanEdit && selectedIds.length > 0 && (
        <div className="mb-4 bg-blue-50 border border-blue-200 rounded p-3 flex flex-wrap gap-3 items-center">
          <span className="text-sm">{selectedIds.length} sélection(s)</span>
          <select className="border px-2 py-1" value={bulkType} onChange={e => setBulkType(e.target.value)}>
            <option value="">Type groupé...</option>
            {typeOptions.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
            <button type="button" onClick={applyBulkType} className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm">Appliquer</button>
            <button type="button" onClick={clearSelection} className="px-3 py-1 rounded bg-gray-300 hover:bg-gray-400 text-sm">Vider</button>
        </div>
      )}
      {confirmDelete.open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40">
          <div className="bg-white rounded shadow-lg w-80 p-5 space-y-4">
            <h3 className="text-lg font-semibold">Confirmation</h3>
            <p className="text-sm text-gray-700">
              Supprimer la société <span className="font-medium">{confirmDelete.nom}</span> ?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={cancelDelete} className="px-3 py-1 rounded bg-gray-200 hover:bg-gray-300 text-sm">Annuler</button>
              <button onClick={handleDelete} className="px-3 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-sm">Supprimer</button>
            </div>
          </div>
        </div>
      )}
      <div className="mb-3 flex items-start gap-2">
        <div className="relative w-full max-w-md">
          <input
            className="border px-2 py-1 w-full"
            type="text"
            placeholder={
              searchField === 'nom' ? 'Rechercher par nom...' :
              searchField === 'type' ? 'Rechercher par type (ex: CORPORATE)...' :
              searchField === 'Voucher' ? 'Rechercher par voucher...' :
              'Rechercher par nom, type ou voucher...'
            }
            value={search}
            onChange={e => setSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
          />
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
          className="border px-2 py-1"
          value={searchField}
          onChange={(e) => setSearchField(e.target.value)}
        >
          <option value="all">Tous</option>
          <option value="nom">Nom</option>
          <option value="type">Type</option>
          <option value="Voucher">Voucher</option>
        </select>
      </div>
      {loading ? <div>Chargement...</div> : error ? <div className="text-red-500">{error}</div> : (
        <table className="min-w-full border mb-4">
          <thead>
            <tr className="bg-gray-100">
              {userCanEdit && (
                <th className="border px-2 py-1 w-8 text-center">
                  <input type="checkbox" onChange={(e) => e.target.checked ? selectAllVisible() : clearSelection()} checked={selectedIds.length>0 && societesFiltered.every(s => selectedIds.includes(s.id))} />
                </th>
              )}
              <th className="border px-2 py-1">Nom</th>
              <th className="border px-2 py-1">Type</th>
              <th className="border px-2 py-1">Voucher</th>
              {userCanEdit && <th className="border px-2 py-1">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {societesFiltered.map(soc => (
              <React.Fragment key={soc.id}>
              <tr id={`soc-row-${soc.id}`} className={selectedIds.includes(soc.id) ? 'bg-blue-50' : ''}>
                {editingId === soc.id ? (
                  <>
                    {userCanEdit && (
                      <td className="border px-2 py-1 text-center">
                        <input type="checkbox" checked={selectedIds.includes(soc.id)} onChange={() => toggleSelect(soc.id)} />
                      </td>
                    )}
                    <td className="border px-2 py-1">
                      <input className="border px-2 py-1" value={editForm.nom} onChange={e => setEditForm({ ...editForm, nom: e.target.value })} />
                    </td>
                    <td className="border px-2 py-1">
                      <select className="border px-2 py-1" value={editForm.type} onChange={e => setEditForm({ ...editForm, type: e.target.value })}>
                        <option value="">-- Type --</option>
                        {typeOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                    </td>
                    <td className="border px-2 py-1">
                      <input type="text" className="border px-2 py-1" placeholder="Nombre ou XXX" value={editForm.Voucher} onChange={e => setEditForm({ ...editForm, Voucher: e.target.value })} required />
                    </td>
                    {userCanEdit && (
                      <td className="border px-2 py-1">
                        <button
                          className="bg-blue-500 hover:bg-blue-600 transition-colors text-white px-2 py-1 rounded mr-2"
                          type="button"
                          onClick={() => handleEditSave(soc.id)}
                        >Enregistrer</button>
                        <button className="bg-gray-300 hover:bg-gray-400 transition-colors px-2 py-1 rounded" type="button" onClick={handleEditCancel}>Annuler</button>
                      </td>
                    )}
                  </>
                ) : (
                  <>
                    {userCanEdit && (
                      <td className="border px-2 py-1 text-center">
                        <input type="checkbox" checked={selectedIds.includes(soc.id)} onChange={() => toggleSelect(soc.id)} />
                      </td>
                    )}
                    <td className="border px-2 py-1">{soc.nom}</td>
                    <td className="border px-2 py-1">{soc.type}</td>
                    <td className="border px-2 py-1">{soc.Voucher}</td>
                    {userCanEdit && (
                      <td className="border px-2 py-1 flex gap-2">
                        <button className="bg-yellow-500 hover:bg-yellow-600 transition-colors text-white px-2 py-1 rounded" onClick={() => handleEdit(soc)}>Modifier</button>
                        <button className="bg-indigo-500 hover:bg-indigo-600 transition-colors text-white px-2 py-1 rounded" onClick={() => toggleDetails(soc)}>{openDetails[soc.id] ? 'Masquer' : 'Détails'}</button>
                        <button className="bg-red-500 hover:bg-red-600 transition-colors text-white px-2 py-1 rounded" onClick={() => askDelete(soc)}>Supprimer</button>
                      </td>
                    )}
                  </>
                )}
              </tr>
              {openDetails[soc.id] && (
                <tr className="bg-gray-50">
                  <td className="border px-2 py-2 text-center">↳</td>
                  <td className="border px-2 py-2" colSpan={4}>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <h4 className="text-sm font-semibold">Interlocuteurs</h4>
                        <button type="button" className="text-xs px-2 py-1 rounded bg-gray-300 hover:bg-gray-400" onClick={() => toggleDetails(soc)}>Fermer</button>
                      </div>
                      <div className="space-y-2">
                        {(interlocuteursMap[soc.id] || []).map(inter => {
                          const isEditing = !!editingInterlocuteur[inter.id];
                          return (
                            <div key={inter.id} className="flex flex-col sm:flex-row gap-2 items-start sm:items-center border rounded p-2 bg-white">
                              {isEditing ? (
                                <>
                                  <input className="border px-2 py-1 w-full sm:w-48" value={editingInterlocuteur[inter.id].nom} onChange={e => changeEditInterlocuteur(inter.id, 'nom', e.target.value)} />
                                  <input className="border px-2 py-1 w-full sm:w-48" value={editingInterlocuteur[inter.id].contact} onChange={e => changeEditInterlocuteur(inter.id, 'contact', e.target.value)} />
                                  <input className="border px-2 py-1 w-full sm:w-48" placeholder="Fonction" value={editingInterlocuteur[inter.id].fonction} onChange={e => changeEditInterlocuteur(inter.id, 'fonction', e.target.value)} />
                                  {!isValidPhone(editingInterlocuteur[inter.id].contact) && editingInterlocuteur[inter.id].contact && (
                                    <span className="text-xs text-red-600">Téléphone invalide</span>
                                  )}
                                  {userCanEdit && (
                                    <div className="flex gap-2 ml-auto">
                                      <button className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-2 py-1 rounded" onClick={() => saveEditInterlocuteur(inter.id)}>Sauver</button>
                                      <button className="bg-gray-300 hover:bg-gray-400 text-xs px-2 py-1 rounded" onClick={() => cancelEditInterlocuteur(inter.id)}>Annuler</button>
                                    </div>
                                  )}
                                </>
                              ) : (
                                <>
                                  <span className="text-sm font-medium">{inter.nom}</span>
                                  <span className="text-sm text-gray-600">{inter.contact || '—'}</span>
                                  <span className="text-sm text-gray-600 italic">{inter.fonction || '—'}</span>
                                  {userCanEdit && (
                                    <div className="flex gap-2 ml-auto">
                                      <button className="bg-yellow-500 hover:bg-yellow-600 text-white text-xs px-2 py-1 rounded" onClick={() => startEditInterlocuteur(inter)}>Modifier</button>
                                      <button className="bg-red-500 hover:bg-red-600 text-white text-xs px-2 py-1 rounded" onClick={() => deleteInterlocuteur(inter)}>Supprimer</button>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {userCanEdit && (
                        <div className="border rounded p-2 bg-white flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                          <input className="border px-2 py-1 w-full sm:w-48" placeholder="Nom interlocuteur" value={newInterlocuteur[soc.id]?.nom || ''} onChange={e => handleNewInterChange(soc.id, 'nom', e.target.value)} />
                          <input className="border px-2 py-1 w-full sm:w-48" placeholder="Contact" value={newInterlocuteur[soc.id]?.contact || ''} onChange={e => handleNewInterChange(soc.id, 'contact', e.target.value)} />
                          <input className="border px-2 py-1 w-full sm:w-48" placeholder="Fonction (ex: DAF)" value={newInterlocuteur[soc.id]?.fonction || ''} onChange={e => handleNewInterChange(soc.id, 'fonction', e.target.value)} />
                          {newInterlocuteur[soc.id]?.contact && !isValidPhone(newInterlocuteur[soc.id]?.contact) && (
                            <span className="text-xs text-red-600">Téléphone invalide</span>
                          )}
                          <button type="button" className="bg-green-600 hover:bg-green-700 text-white text-xs px-3 py-1 rounded ml-auto" onClick={() => addInterlocuteur(soc.id)}>Ajouter</button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      )}
      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setAdding(false)} />
          <div className="relative bg-white rounded-lg shadow-xl w-full max-w-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b rounded-t-lg">
              <h3 className="text-lg font-semibold">Ajouter une société</h3>
              <button onClick={() => setAdding(false)} className="text-gray-500 hover:text-gray-700">✕</button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4 max-h-[calc(100vh-12rem)] overflow-y-auto">
              <div>
                <label className="block text-sm font-semibold mb-1">Informations de la société</label>
                <div className="flex flex-wrap gap-2">
                  <input className="border px-2 py-1 flex-1 min-w-[200px]" placeholder="Nom" value={form.nom} onChange={e => setForm({ ...form, nom: e.target.value })} required />
                  <select className="border px-2 py-1" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                    <option value="">-- Type --</option>
                    {typeOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                  <input type="text" className="border px-2 py-1" placeholder="Voucher (nombre ou XXX)" value={form.Voucher} onChange={e => setForm({ ...form, Voucher: e.target.value })} required />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Interlocuteur principal</label>
                <div className="flex flex-wrap gap-2">
                  <input className="border px-2 py-1 flex-1 min-w-[200px]" placeholder="Nom interlocuteur" value={form.nomInterlo} onChange={e => setForm({ ...form, nomInterlo: e.target.value })} />
                  <input className="border px-2 py-1 flex-1 min-w-[160px]" placeholder="Contact" value={form.contactInterlo} onChange={e => setForm({ ...form, contactInterlo: e.target.value })} />
                  <input className="border px-2 py-1 flex-1 min-w-[180px]" placeholder="Fonction (ex: DAF)" value={form.fonction} onChange={e => setForm({ ...form, fonction: e.target.value })} />
                </div>
                {form.contactInterlo && !isValidPhone(form.contactInterlo) && (
                  <span className="text-xs text-red-600 mt-1 block">Téléphone invalide (8-15 chiffres)</span>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <button className="px-4 py-2 border rounded hover:bg-gray-50" type="button" onClick={() => setAdding(false)}>Annuler</button>
                <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 transition-colors text-white rounded" type="submit">Ajouter</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {!adding && (
        <button className="bg-green-500 hover:bg-green-600 transition-colors text-white px-4 py-2 rounded" onClick={() => setAdding(true)}>Ajouter une société</button>
      )}
    </div>
  );
}

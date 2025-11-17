import React, { useState, useEffect } from 'react';
import api from '../services/api';
import * as XLSX from 'xlsx';
import { useNavigate } from 'react-router-dom';
import { canEdit } from '../utils/auth';

// Constantes pour le formulaire individuel
const IND_TYPES_PAIEMENT = [
  { value: 'IND', label: 'Individuel' },
  { value: 'BANQUE', label: 'Banque' },
  { value: 'REFERENCE', label: 'Référence' },
  { value: 'CHEQUE', label: 'Chèque' }
];
const IND_TYPES_REFERENCE = [
  { value: 'VIREMENT', label: 'Virement' },
  { value: 'CHEQUE', label: 'Chèque' },
  { value: 'ESPECE', label: 'Espèce' }
];

export default function PaiementsPage() {
  const navigate = useNavigate();
  const userCanEdit = canEdit(); // Vérifier si l'utilisateur peut modifier
  const [paiements, setPaiements] = useState([]);
  const [factures, setFactures] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: '', type: '' });
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [filterMonth, setFilterMonth] = useState(''); // '' = tous les mois
  const [filterType, setFilterType] = useState(''); // filtre type global
  const [showModal, setShowModal] = useState(false);
  const [editingPaiement, setEditingPaiement] = useState(null);
  const [modalSocieteFilter, setModalSocieteFilter] = useState(''); // filtre société dans le modal
  const [modalSocieteSearch, setModalSocieteSearch] = useState(''); // texte de recherche société
  const [modalSocieteSuggestions, setModalSocieteSuggestions] = useState([]); // suggestions société
  const [showModalSocieteSuggestions, setShowModalSocieteSuggestions] = useState(false);
  const [modalTypeFilter, setModalTypeFilter] = useState(''); // filtre type dans le modal
  const [listesOptions, setListesOptions] = useState({
    references: ['VIREMENT', 'CHEQUE', 'ESPECE'],
    banques: ['SGBCI1', 'SGBCI2', 'BOA']
  });
  const [showListesModal, setShowListesModal] = useState(false);
  const [newReference, setNewReference] = useState('');
  const [newBanque, setNewBanque] = useState('');
  const [confirmDialog, setConfirmDialog] = useState({ show: false, message: '', onConfirm: null });
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportMode, setExportMode] = useState('selection'); // 'selection' | 'dates' | 'filtered'
  const [exportDateDebut, setExportDateDebut] = useState('');
  const [exportDateFin, setExportDateFin] = useState('');
  const [selectedPaiements, setSelectedPaiements] = useState([]);
  const [formData, setFormData] = useState({
    facture_id: '',
    montant_paye: '',
    date_paiement: new Date().toISOString().slice(0, 10),
    date_enregistr_paiement: new Date().toISOString().slice(0, 10),
    reference: '',
    banque: '',
    numero_cheque: '',
    est_regularisation: false
  });

  // Etats pour le nouveau bouton "Paiement individuel" (unifier la saisie)
  const [showIndModal, setShowIndModal] = useState(false);
  const [individuels, setIndividuels] = useState([]);
  const [indBanques, setIndBanques] = useState([]);
  const [indClientSearch, setIndClientSearch] = useState(''); // Texte de recherche client
  const [indClientSuggestions, setIndClientSuggestions] = useState([]);
  const [showIndClientSuggestions, setShowIndClientSuggestions] = useState(false);
  const [indForm, setIndForm] = useState({
    contrat_id: '',
    montant: '',
    date_paiement: new Date().toISOString().slice(0, 10),
    date_enregistrement: new Date().toISOString().slice(0, 10),
    type_paiement: 'IND',
    banque: '',
    reference: '',
    numero_cheque: ''
  });

  const monthsLabels = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];

  useEffect(() => {
    loadAll();
    // Charger les listes depuis localStorage
    const savedListes = localStorage.getItem('assurrec_listes_options');
    if (savedListes) {
      try {
        setListesOptions(JSON.parse(savedListes));
      } catch (e) {
        console.error('Erreur chargement listes:', e);
      }
    }
  }, []);

  // Suggestions de recherche
  useEffect(() => {
  // ...existing code...
    const term = (search || '').toLowerCase().trim();
    if (!term) { setSuggestions([]); return; }
    const pool = societes.map(s => s.nom || '');
    const uniq = Array.from(new Set(pool.filter(v => v && v.toLowerCase().includes(term))));
    setSuggestions(uniq.slice(0, 8));
  }, [search, societes]);

  // Suggestions de société dans le modal
  useEffect(() => {
    const term = (modalSocieteSearch || '').toLowerCase().trim();
    if (!term) { 
      setModalSocieteSuggestions([]); 
      return; 
    }
    const filtered = societes
      .filter(s => !modalTypeFilter || s.type === modalTypeFilter)
      .filter(s => (s.nom || '').toLowerCase().includes(term))
      .sort((a, b) => (a.nom || '').localeCompare(b.nom || ''))
      .slice(0, 10);
    setModalSocieteSuggestions(filtered);
  }, [modalSocieteSearch, societes, modalTypeFilter]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [paiRes, facRes, socRes, indRes] = await Promise.all([
        api.get('/paiements'),
        api.get('/factures'),
        api.get('/societes'),
        api.get('/individuels')
      ]);
      setPaiements(paiRes.data || []);
      setFactures(facRes.data || []);
      setSocietes(socRes.data || []);
      setIndividuels(indRes.data || []);
    } catch (err) {
      showToast('Erreur chargement données', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = 'info', duration = 3000) => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: '' }), duration);
  };

  const openAddModal = () => {
    setEditingPaiement(null);
    setModalSocieteFilter('');
    setModalSocieteSearch('');
    setModalTypeFilter('');
    setFormData({
      facture_id: '',
      montant_paye: '',
      date_paiement: new Date().toISOString().slice(0, 10),
      date_enregistr_paiement: new Date().toISOString().slice(0, 10),
      reference: '',
      banque: '',
      numero_cheque: '',
      est_regularisation: false
    });
    setShowModal(true);
  };

  // Ouvrir le modal Individuel (chargement lazy des clients existants)
  const openIndModal = async () => {
    try {
      // Charger la liste des clients individuels pour alimenter le sélecteur
      const res = await api.get('/individuels');
      const list = res.data || [];
      setIndividuels(list);
      const uniqueBanques = Array.from(new Set(list.map(i => i.banque).filter(Boolean))).sort();
      setIndBanques(uniqueBanques);
    } catch (e) {
      showToast("Erreur de chargement des clients individuels", 'error');
    }
    // Réinitialiser le formulaire et afficher le modal
    setIndClientSearch('');
    setIndClientSuggestions([]);
    setShowIndClientSuggestions(false);
    setIndForm({
      contrat_id: '',
      montant: '',
      date_paiement: new Date().toISOString().slice(0, 10),
      date_enregistrement: new Date().toISOString().slice(0, 10),
      type_paiement: 'IND',
      banque: '',
      reference: '',
      numero_cheque: ''
    });
    setShowIndModal(true);
  };
  
  // Suggestions client pour le champ de saisie libre
  useEffect(() => {
    const term = (indClientSearch || '').toLowerCase().trim();
    if (!term) {
      setIndClientSuggestions([]);
      return;
    }
    const filtered = individuels.filter(ind => {
      const nom = (ind.nom_client || '').toLowerCase();
      const police = (ind.numero_police || '').toLowerCase();
      return nom.includes(term) || police.includes(term);
    }).slice(0, 8);
    setIndClientSuggestions(filtered);
  }, [indClientSearch, individuels]);

  const closeIndModal = () => {
    setShowIndModal(false);
  };

  const handleIndFormChange = (e) => {
    const { name, value } = e.target;
    setIndForm(prev => ({ ...prev, [name]: value }));
  };

  const handleIndSubmit = async (e) => {
    e.preventDefault();
    if (!indForm.contrat_id || !indForm.montant || !indForm.date_paiement) {
      return showToast('Veuillez remplir tous les champs obligatoires', 'error');
    }
    try {
      const payload = {
        contrat_id: parseInt(indForm.contrat_id),
        montant: parseFloat(indForm.montant),
        date_paiement: indForm.date_paiement,
        date_enregistrement: indForm.date_enregistrement,
        type_paiement: indForm.type_paiement,
        banque: indForm.banque || null,
        reference: indForm.reference || null,
        numero_cheque: indForm.numero_cheque || null
      };
      await api.post('/paiements_individuels', payload);
      // Toast enrichi avec bouton
      setToast({
        show: true,
        message: 'Paiement individuel enregistré ✅',
        type: 'success'
      });
      // Auto-hide après 5s si l'utilisateur ne clique pas
      setTimeout(() => setToast({ show: false, message: '', type: '' }), 5000);
      setShowIndModal(false);
      // Recharger les paiements pour voir l'entrée croisée
      loadAll();
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur';
      showToast('Erreur : ' + msg, 'error', 5000);
    }
  };

  const openEditModal = (paiement) => {
    setEditingPaiement(paiement);
    // Pré-remplir le filtre société avec la société de la facture
    const facture = factures.find(f => f.id === parseInt(paiement.facture_id));
    const societe = societes.find(s => s.id === parseInt(facture?.societe_id));
    setModalSocieteFilter(facture?.societe_id ? String(facture.societe_id) : '');
    setModalSocieteSearch(societe?.nom || '');
    setModalTypeFilter(societe?.type || '');
    setFormData({
      facture_id: paiement.facture_id || '',
      montant_paye: paiement.montant_paye || '',
      date_paiement: paiement.date_paiement ? new Date(paiement.date_paiement).toISOString().slice(0, 10) : '',
      date_enregistr_paiement: paiement.date_enregistr_paiement ? new Date(paiement.date_enregistr_paiement).toISOString().slice(0, 10) : '',
      reference: paiement.reference || '',
      banque: paiement.banque || '',
      numero_cheque: paiement.numero_cheque || '',
      est_regularisation: paiement.est_regularisation || false
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingPaiement(null);
    setModalSocieteFilter('');
    setModalTypeFilter('');
    setFormData({
      facture_id: '',
      montant_paye: '',
      date_paiement: new Date().toISOString().slice(0, 10),
      date_enregistr_paiement: new Date().toISOString().slice(0, 10),
      reference: '',
      banque: '',
      numero_cheque: '',
      est_regularisation: false
    });
  };

  const saveListesToLocalStorage = (newListes) => {
    localStorage.setItem('assurrec_listes_options', JSON.stringify(newListes));
    setListesOptions(newListes);
  };

  const showConfirmDialog = (message, onConfirm) => {
    setConfirmDialog({ show: true, message, onConfirm });
  };

  const hideConfirmDialog = () => {
    setConfirmDialog({ show: false, message: '', onConfirm: null });
  };

  const handleConfirm = () => {
    if (confirmDialog.onConfirm) {
      confirmDialog.onConfirm();
    }
    hideConfirmDialog();
  };

  const addReference = () => {
    if (!newReference.trim()) return;
    const upperRef = newReference.trim().toUpperCase();
    if (listesOptions.references.includes(upperRef)) {
      showToast('Cette référence existe déjà', 'error');
      return;
    }
    showConfirmDialog(
      `Voulez-vous vraiment ajouter le mode de paiement "${upperRef}" ?`,
      () => {
        const newListes = {
          ...listesOptions,
          references: [...listesOptions.references, upperRef]
        };
        saveListesToLocalStorage(newListes);
        setNewReference('');
        showToast('Mode de paiement ajouté avec succès', 'success');
      }
    );
  };

  const removeReference = (ref) => {
    showConfirmDialog(
      `Êtes-vous sûr de vouloir supprimer le mode de paiement "${ref}" ? Cette action est irréversible.`,
      () => {
        const newListes = {
          ...listesOptions,
          references: listesOptions.references.filter(r => r !== ref)
        };
        saveListesToLocalStorage(newListes);
        showToast('Mode de paiement supprimé avec succès', 'success');
      }
    );
  };

  const addBanque = () => {
    if (!newBanque.trim()) return;
    const upperBanque = newBanque.trim().toUpperCase();
    if (listesOptions.banques.includes(upperBanque)) {
      showToast('Cette banque existe déjà', 'error');
      return;
    }
    showConfirmDialog(
      `Voulez-vous vraiment ajouter la banque "${upperBanque}" ?`,
      () => {
        const newListes = {
          ...listesOptions,
          banques: [...listesOptions.banques, upperBanque]
        };
        saveListesToLocalStorage(newListes);
        setNewBanque('');
        showToast('Banque ajoutée avec succès', 'success');
      }
    );
  };

  const removeBanque = (banque) => {
    showConfirmDialog(
      `Êtes-vous sûr de vouloir supprimer la banque "${banque}" ? Cette action est irréversible.`,
      () => {
        const newListes = {
          ...listesOptions,
          banques: listesOptions.banques.filter(b => b !== banque)
        };
        saveListesToLocalStorage(newListes);
        showToast('Banque supprimée avec succès', 'success');
      }
    );
  };

  const exportToExcel = () => {
    let paiementsToExport = [];
    let filename = '';

    if (exportMode === 'selection') {
      if (selectedPaiements.length === 0) {
        showToast('Aucune ligne sélectionnée à exporter', 'error');
        return;
      }
      paiementsToExport = paiements.filter(p => selectedPaiements.includes(p.id));
      filename = `Paiements_Selection_${new Date().toISOString().slice(0, 10)}.xlsx`;
    } else if (exportMode === 'dates') {
      if (!(exportDateDebut && exportDateFin)) {
        showToast("Veuillez choisir une plage de dates à exporter", 'error');
        return;
      }
      paiementsToExport = paiements.filter(p => {
        const dateEnreg = new Date(p.date_enregistr_paiement);
        const debut = new Date(exportDateDebut);
        const fin = new Date(exportDateFin);
        return dateEnreg >= debut && dateEnreg <= fin;
      });
      filename = `Paiements_${exportDateDebut}_au_${exportDateFin}.xlsx`;
    } else if (exportMode === 'filtered') {
      // Exporter uniquement ce qui est visible selon les filtres actifs
      paiementsToExport = paiementsFiltered;
      const filters = [];
      if (search) filters.push(`recherche-${search}`);
      if (filterType) filters.push(`type-${filterType}`);
      if (filterYear) filters.push(`annee-${filterYear}`);
      if (filterMonth !== '') filters.push(`mois-${monthsLabels[parseInt(filterMonth)]}`);
      const filterSuffix = filters.length > 0 ? `_Filtres-${filters.join('_')}` : '_Tous';
      filename = `Paiements${filterSuffix}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    } else {
      showToast('Mode export invalide', 'error');
      return;
    }

    if (paiementsToExport.length === 0) {
      showToast('Aucun paiement à exporter', 'error');
      return;
    }

    // Préparer les données pour Excel
    const excelData = paiementsToExport.map(p => {
      const isIndividuel = !!p.contrat_id;
      let societeExcel = '';
      let voucherExcel = '—';
      let montantFacture = 0;
      let solde = 0;
      if (isIndividuel) {
        const ind = individuels.find(i => parseInt(i.id) === parseInt(p.contrat_id));
        societeExcel = ind?.nom_client || 'Individuel';
        voucherExcel = ind?.numero_police || '—';
        montantFacture = 0;
        solde = 0 - parseFloat(p.montant_paye || 0);
      } else {
        const info = getFactureInfo(p.facture_id);
        societeExcel = info.societe;
        montantFacture = parseFloat(info.montant || 0);
        solde = montantFacture - parseFloat(p.montant_paye || 0);
        const monthLetter = getMonthLetter(p.date_paiement);
        const year2 = getYearTwoDigits(p.date_paiement);
        if (info.socVoucher) {
          voucherExcel = `${info.socVoucher}${year2 || ''}${monthLetter || ''}`;
        } else if (info.voucher) {
          voucherExcel = `${info.voucher}${year2 || ''}${monthLetter || ''}`;
        } else if (year2 && monthLetter) {
          voucherExcel = `${year2}${monthLetter}`;
        }
      }

      return {
        'ID': p.id,
        'Société': societeExcel,
        'Date Paiement': formatDateShort(p.date_paiement),
        'Voucher': voucherExcel,
        'Montant Facture': montantFacture,
        'Montant Payé': parseFloat(p.montant_paye || 0),
        'Solde': solde,
        'Date Enreg.': formatDate(p.date_enregistr_paiement),
        'Référence': p.reference || '',
        'Numéro Chèque': p.numero_cheque || '',
        'Banque': p.banque || '',
        'Régularisation': p.est_regularisation ? 'Oui' : 'Non'
      };
    });

    // Créer le workbook et la feuille
    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Paiements');

    // Ajuster la largeur des colonnes
    const colWidths = [
      { wch: 6 },  // ID
      { wch: 30 }, // Société
      { wch: 12 }, // Date Paiement
      { wch: 10 }, // Voucher
      { wch: 15 }, // Montant Facture
      { wch: 15 }, // Montant Payé
      { wch: 15 }, // Solde
      { wch: 12 }, // Date Enreg.
      { wch: 12 }, // Référence
      { wch: 15 }, // Numéro Chèque
      { wch: 12 }, // Banque
      { wch: 14 }  // Régularisation
    ];
    ws['!cols'] = colWidths;
    
    // Télécharger le fichier
    XLSX.writeFile(wb, filename);
    
    showToast(`Export réussi : ${paiementsToExport.length} paiements exportés`, 'success');
    setShowExportModal(false);
    setSelectedPaiements([]);
  };

  const exportSelectedToExcel = () => {
    if (selectedPaiements.length === 0) {
      showToast('Veuillez sélectionner au moins un paiement', 'error');
      return;
    }
    exportToExcel();
  };

  const toggleSelectPaiement = (id) => {
    setSelectedPaiements(prev => 
      prev.includes(id) 
        ? prev.filter(pId => pId !== id)
        : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedPaiements.length === paiementsFiltered.length) {
      setSelectedPaiements([]);
    } else {
      setSelectedPaiements(paiementsFiltered.map(p => p.id));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Vérifier si on est dans le cas A DEFINIR (paiement sans facture autorisé)
    const selectedSociete = societes.find(s => String(s.id) === String(modalSocieteFilter));
    const isADefinir = selectedSociete?.nom === 'A DEFINIR';
    
    // Validation : facture obligatoire sauf pour A DEFINIR
    if (!isADefinir && !formData.facture_id) {
      return showToast('Veuillez sélectionner une facture', 'error');
    }
    
    if (!formData.montant_paye || !formData.date_paiement) {
      return showToast('Veuillez remplir tous les champs obligatoires', 'error');
    }

    try {
      // Maintenant la base contient les colonnes reference & banque, on les envoie systématiquement
      const payload = {
        facture_id: formData.facture_id ? parseInt(formData.facture_id) : null,
        // Lorsqu'on est en A DEFINIR et sans facture, on stocke aussi la société
        societe_id: (!formData.facture_id && isADefinir && selectedSociete?.id) ? parseInt(selectedSociete.id) : null,
        montant_paye: parseFloat(formData.montant_paye),
        date_paiement: formData.date_paiement,
        date_enregistr_paiement: formData.date_enregistr_paiement,
        reference: formData.reference || null,
        banque: formData.banque || null,
        numero_cheque: formData.numero_cheque || null,
        est_regularisation: formData.est_regularisation || false
      };

      if (editingPaiement) {
        await api.put(`/paiements/${editingPaiement.id}`, payload);
        setPaiements(prev => prev.map(p => p.id === editingPaiement.id ? { ...p, ...payload } : p));
        showToast('Paiement mis à jour', 'success');
      } else {
        const res = await api.post('/paiements', payload);
        setPaiements(prev => [...prev, { id: res.data.insertedId, ...payload }]);
        showToast('Paiement ajouté', 'success');
      }
      closeModal();
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur';
      showToast('Erreur : ' + msg, 'error', 5000);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Confirmer la suppression de ce paiement ?')) return;
    try {
      await api.delete(`/paiements/${id}`);
      setPaiements(prev => prev.filter(p => p.id !== id));
      showToast('Paiement supprimé', 'success');
    } catch (err) {
      const msg = err?.response?.data?.error?.sqlMessage || err?.response?.data?.error || err.message || 'Erreur';
      showToast('Erreur suppression : ' + msg, 'error', 5000);
    }
  };

  const getFactureInfo = (factureId) => {
    const facture = factures.find(f => f.id === parseInt(factureId));
    if (!facture) return { societe: 'N/A', montant: 0, date: '', voucher: '', socVoucher: '' };
    const societe = societes.find(s => s.id === parseInt(facture.societe_id));
    return {
      societe: societe?.nom || `ID ${facture.societe_id}`,
      montant: facture.montant || 0,
      date: facture.date_facture || '',
      // Certains schémas peuvent avoir "voucher" ou "Voucher" selon la casse
      voucher: facture.voucher ?? facture.Voucher ?? '',
      socVoucher: societe?.voucher ?? societe?.Voucher ?? ''
    };
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR');
  };

  const formatDateShort = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const mois = String(date.getMonth() + 1).padStart(2, '0');
    const annee = date.getFullYear();
    return `${mois}/${annee}`;
  };

  const formatMontant = (montant) => {
    return new Intl.NumberFormat('fr-FR', { 
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(montant);
  };

  // Lettre du mois pour le voucher: A=Janvier, B=Février, ..., L=Décembre
  const getMonthLetter = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const idx = d.getMonth(); // 0..11
    return String.fromCharCode('A'.charCodeAt(0) + idx);
  };

  // Deux derniers chiffres de l'année à partir de la date
  const getYearTwoDigits = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    return String(d.getFullYear()).slice(-2);
  };

  const paiementsFiltered = paiements.filter(p => {
    // Filtre par recherche (nom société)
    if (search) {
      const term = search.toLowerCase();
      let label = '';
      if (p.contrat_id) {
        const ind = individuels.find(i => parseInt(i.id) === parseInt(p.contrat_id));
        label = (ind?.nom_client || '').toLowerCase();
      } else {
        const info = getFactureInfo(p.facture_id);
        label = (info.societe || '').toLowerCase();
      }
      if (!label.includes(term)) return false;
    }

    // Filtre par type global
    // Filtre par type global
    if (filterType) {
      // Cas spécial : filtre "IND" - traité en priorité
      if (filterType === 'IND') {
        // Afficher uniquement les paiements individuels avec numero_police numérique
        if (!p.contrat_id) return false;
        const ind = individuels.find(i => parseInt(i.id) === parseInt(p.contrat_id));
        if (!ind) return false;
        const numeroPolice = ind.numero_police || '';
        if (!/^\d+$/.test(numeroPolice.trim())) return false;
        return true; // Inclure seulement si toutes les conditions sont remplies
      }
      
      // Cas spécial : filtre "A DEFINIR"
      if (filterType === 'A_DEFINIR') {
        // Afficher uniquement les paiements liés à la société "A DEFINIR"
        if (p.contrat_id) {
          // Paiement individuel => vérifier si lié à A DEFINIR
          const ind = individuels.find(i => parseInt(i.id) === parseInt(p.contrat_id));
          if (!ind || !ind.societe_id) return false;
          
          const societeInd = societes.find(s => parseInt(s.id) === parseInt(ind.societe_id));
          if (societeInd?.nom !== 'A DEFINIR') return false;
        } else {
          // Paiement entreprise => vérifier si société = A DEFINIR
          let nomSoc = '';
          if (p.facture_id) {
            const f = factures.find(fa => parseInt(fa.id) === parseInt(p.facture_id));
            if (f) {
              const s = societes.find(ss => parseInt(ss.id) === parseInt(f.societe_id));
              nomSoc = s?.nom || '';
            }
          } else if (p.societe_id) {
            const s = societes.find(ss => parseInt(ss.id) === parseInt(p.societe_id));
            nomSoc = s?.nom || '';
          }
          if (nomSoc !== 'A DEFINIR') return false;
        }
      } else {
        // Filtre par type classique (ENTREPRISE, etc.)
        if (p.contrat_id) {
          // Paiement avec contrat_id => vérifier le type de la société de l'individuel
          const ind = individuels.find(i => parseInt(i.id) === parseInt(p.contrat_id));
          if (!ind || !ind.societe_id) {
            // Pas d'individuel trouvé ou pas de société => exclure
            return false;
          }
          
          const societeInd = societes.find(s => parseInt(s.id) === parseInt(ind.societe_id));
          const typeSocieteInd = societeInd?.type || '';
          
          // Le type doit correspondre exactement
          if (typeSocieteInd !== filterType) {
            return false;
          }
        } else {
          // Paiement sans contrat_id => paiement entreprise classique
          let typeSoc = '';
          if (p.facture_id) {
            const f = factures.find(fa => parseInt(fa.id) === parseInt(p.facture_id));
            if (f) {
              const s = societes.find(ss => parseInt(ss.id) === parseInt(f.societe_id));
              typeSoc = s?.type || '';
            }
          } else if (p.societe_id) {
            const s = societes.find(ss => parseInt(ss.id) === parseInt(p.societe_id));
            typeSoc = s?.type || '';
          }
          if (typeSoc !== filterType) return false;
        }
      }
    }

    // Filtre par date
    if (p.date_paiement) {
      const d = new Date(p.date_paiement);
      const year = d.getFullYear();
      const month = d.getMonth();
      
      if (filterYear && year !== filterYear) return false;
      if (filterMonth !== '' && month !== parseInt(filterMonth)) return false;
    }

    return true;
  });

  // Calcul des totaux
  const totalPaye = paiementsFiltered.reduce((sum, p) => sum + parseFloat(p.montant_paye || 0), 0);

  return (
    <div className="space-y-4">
      {/* Toast notification */}
      {toast.show && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded shadow-lg flex items-center gap-3 ${
          toast.type === 'success' ? 'bg-green-600' : toast.type === 'error' ? 'bg-red-600' : 'bg-blue-600'
        } text-white`}>
          <span>{toast.message}</span>
          {toast.type === 'success' && (
            <button
              onClick={() => {
                // Naviguer vers la feuille des paiements individuels
                navigate('/dashboard/feuille_paiements_individuels');
                setToast({ show: false, message: '', type: '' });
              }}
              className="ml-2 px-3 py-1 rounded bg-white/20 hover:bg-white/30 text-xs font-semibold"
            >Voir la feuille →</button>
          )}
          <button
            onClick={() => setToast({ show: false, message: '', type: '' })}
            className="px-2 py-1 rounded bg-black/20 hover:bg-black/30 text-xs"
            title="Fermer"
          >✕</button>
        </div>
      )}

      {/* En-tête */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Paiements</h2>
        <div className="flex gap-2">
          <button
            onClick={() => { setExportMode(selectedPaiements.length > 0 ? 'selection' : 'dates'); setShowExportModal(true); }}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
            title="Exporter vers Excel"
          >
            📊 Exporter Excel
          </button>
          {userCanEdit && (
            <button
              onClick={() => setShowListesModal(true)}
              className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
              title="Gérer les listes Référence et Banque"
            >
              ⚙️ Gérer listes
            </button>
          )}
          {userCanEdit && (
            <>
              <button
                onClick={openIndModal}
                className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700"
                title="Enregistrer un paiement individuel (clients Individuel)"
              >
                + Paiement individuel
              </button>
              <button
                onClick={openAddModal}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                + Nouveau paiement
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex justify-end mb-2">
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          onClick={() => navigate('/dashboard/factures')}
        >Voir les factures</button>
      </div>
      {/* Filtres */}
      <div className="bg-white p-4 rounded-lg shadow space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Recherche */}
          <div className="relative flex-1 min-w-[250px]">
            <div className="flex items-center gap-1">
              <input
                className="border px-3 py-2 w-full rounded"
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
                  className="px-2 py-2 border rounded hover:bg-gray-100 text-gray-600"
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

          {/* Type */}
          <select
            className="border px-3 py-2 rounded"
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
            title="Filtrer par type"
          >
            <option value="">Tous les types</option>
            {Array.from(new Set([
              ...societes.map(s => s.type).filter(Boolean),
              (individuels && individuels.length ? 'IND' : null)
            ].filter(Boolean))).sort().map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
            <option value="A_DEFINIR">A DEFINIR</option>
          </select>

          {/* Année */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setFilterYear(y => y - 1)}
              className="px-2 py-2 border rounded hover:bg-gray-100"
              aria-label="Année précédente"
            >⟨</button>
            <span className="min-w-[70px] text-center font-semibold">{filterYear}</span>
            <button
              onClick={() => setFilterYear(y => y + 1)}
              className="px-2 py-2 border rounded hover:bg-gray-100"
              aria-label="Année suivante"
            >⟩</button>
          </div>

          {/* Mois */}
          <select
            className="border px-3 py-2 rounded"
            value={filterMonth}
            onChange={e => setFilterMonth(e.target.value)}
          >
            <option value="">Tous les mois</option>
            {monthsLabels.map((m, idx) => (
              <option key={idx} value={idx}>{m}</option>
            ))}
          </select>
        </div>

        {/* Statistiques */}
        <div className="flex items-center justify-between pt-3 border-t">
          <div className="flex items-center gap-6">
            <div>
              <span className="text-sm text-gray-600">Total payé : </span>
              <span className="text-lg font-bold text-green-600">{formatMontant(totalPaye)} FCFA</span>
            </div>
            <div>
              <span className="text-sm text-gray-600">Nombre de paiements : </span>
              <span className="text-lg font-semibold">{paiementsFiltered.length}</span>
            </div>
            {selectedPaiements.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-blue-600">
                  {selectedPaiements.length} sélectionné{selectedPaiements.length > 1 ? 's' : ''}
                </span>
                <button
                  onClick={exportSelectedToExcel}
                  className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1"
                >
                  📊 Exporter la sélection
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tableau */}
      {loading ? (
        <div className="text-center py-8 text-gray-500">Chargement...</div>
      ) : (
        <div className="bg-white shadow rounded-lg overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-3 text-left">
                  <input 
                    type="checkbox"
                    checked={selectedPaiements.length === paiementsFiltered.length && paiementsFiltered.length > 0}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 cursor-pointer"
                    title="Tout sélectionner / Tout désélectionner"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Société</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date Paiement</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Voucher</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Montant Facture</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Montant Payé</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Solde</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date Enreg.</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Référence</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Banque</th>
                {userCanEdit && (
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paiementsFiltered.map(p => {
                const info = getFactureInfo(p.facture_id);
                const isIndividuel = !!p.contrat_id;
                const ind = isIndividuel ? individuels.find(i => parseInt(i.id) === parseInt(p.contrat_id)) : null;
                // Si le paiement n'est pas rattaché à une facture mais possède une société (cas IND + A DEFINIR)
                let societeAffichee = isIndividuel ? (ind?.nom_client || 'Individuel') : info.societe;
                let socFromPaiement = null;
                if (!p.facture_id && p.societe_id) {
                  socFromPaiement = societes.find(s => parseInt(s.id) === parseInt(p.societe_id));
                  if (!isIndividuel) {
                    societeAffichee = socFromPaiement?.nom || `Société ${p.societe_id}`;
                  }
                }
                const solde = isIndividuel
                  ? (0 - parseFloat(p.montant_paye || 0))
                  : (parseFloat(info.montant || 0) - parseFloat(p.montant_paye || 0));
                const soldeColor = solde > 0 ? 'text-red-600' : solde < 0 ? 'text-orange-600' : 'text-gray-400';
                const monthLetter = getMonthLetter(p.date_paiement);
                const year2 = getYearTwoDigits(p.date_paiement);
                // Nouveau format : <voucherSociete><yy><letter>
                // Si le voucher société absent, on retombe sur <voucherFacture><yy><letter>, sinon <yy><letter>
                let voucherComputed = '—';
                if (isIndividuel) {
                  voucherComputed = ind?.numero_police || '—';
                } else {
                  if (info.socVoucher) {
                    voucherComputed = `${info.socVoucher}${year2 || ''}${monthLetter || ''}`;
                  } else if (info.voucher) {
                    voucherComputed = `${info.voucher}${year2 || ''}${monthLetter || ''}`;
                  } else if (year2 && monthLetter) {
                    // Cas particulier: paiement IND + A DEFINIR sans facture => préfixer par 'XXX'
                    if (!p.facture_id && socFromPaiement?.nom === 'A DEFINIR') {
                      voucherComputed = `XXX${year2}${monthLetter}`;
                    } else {
                      voucherComputed = `${year2}${monthLetter}`;
                    }
                  }
                }
                return (
                  <tr key={p.id} className={`hover:bg-gray-50 ${selectedPaiements.includes(p.id) ? 'bg-blue-50' : ''}`}>
                    <td className="px-3 py-4 whitespace-nowrap">
                      <input 
                        type="checkbox"
                        checked={selectedPaiements.includes(p.id)}
                        onChange={() => toggleSelectPaiement(p.id)}
                        className="w-4 h-4 cursor-pointer"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{p.id}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {societeAffichee}
                      {!!p.est_regularisation && (
                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800" title="Régularisation">
                          🔄 REG
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 font-medium">{formatDateShort(p.date_paiement)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{voucherComputed}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-700">{formatMontant(info.montant)} FCFA</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-semibold text-green-600">{formatMontant(p.montant_paye)} FCFA</td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm text-right font-semibold ${soldeColor}`}>{solde === 0 ? '—' : `${formatMontant(Math.abs(solde))} FCFA`}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatDate(p.date_enregistr_paiement)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                      {p.reference || '—'}
                      {p.reference === 'CHEQUE' && p.numero_cheque && (
                        <span className="block text-xs text-gray-500">N° {p.numero_cheque}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{p.banque || '—'}</td>
                    {userCanEdit && (
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm space-x-2">
                        <button
                          onClick={() => openEditModal(p)}
                          className="text-blue-600 hover:text-blue-800"
                        >Modifier</button>
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="text-red-600 hover:text-red-800"
                        >Supprimer</button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {paiementsFiltered.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-6 py-8 text-center text-gray-500">Aucun paiement trouvé</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Paiement Individuel */}
      {showIndModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4">
          <div className="absolute inset-0 bg-black/40" onClick={closeIndModal} />
          <div className="relative bg-white rounded-lg shadow-lg w-full max-w-2xl my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 bg-white rounded-t-lg z-10">
              <h3 className="text-lg font-semibold">Nouveau paiement individuel</h3>
              <button onClick={closeIndModal} className="text-gray-500 hover:text-gray-700">✕</button>
            </div>

            <form onSubmit={handleIndSubmit} className="p-6 space-y-4 max-h-[calc(100vh-12rem)] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Client individuel avec autocomplétion */}
                <div className="md:col-span-2 relative">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Client <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={indClientSearch}
                    onChange={(e) => {
                      setIndClientSearch(e.target.value);
                      setShowIndClientSuggestions(true);
                      // Réinitialiser le contrat_id si on change de texte
                      if (!e.target.value) {
                        setIndForm(prev => ({ ...prev, contrat_id: '' }));
                      }
                    }}
                    onFocus={() => {
                      if (indClientSearch) setShowIndClientSuggestions(true);
                    }}
                    onBlur={() => {
                      // Délai pour permettre le clic sur suggestion
                      setTimeout(() => setShowIndClientSuggestions(false), 200);
                    }}
                    className="w-full border px-3 py-2 rounded"
                    placeholder="Tapez le nom du client ou police..."
                    required
                  />
                  {/* Suggestions */}
                  {showIndClientSuggestions && indClientSuggestions.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {indClientSuggestions.map(ind => (
                        <div
                          key={ind.id}
                          className="px-3 py-2 hover:bg-blue-50 cursor-pointer text-sm"
                          onClick={() => {
                            setIndForm(prev => ({ ...prev, contrat_id: String(ind.id) }));
                            setIndClientSearch(`${ind.nom_client || 'Sans nom'} - Police: ${ind.numero_police || 'N/A'} - Prime: ${Math.round(ind.prime_annuelle || 0).toLocaleString('fr-FR')} FCFA`);
                            setShowIndClientSuggestions(false);
                          }}
                        >
                          <div className="font-semibold">{ind.nom_client || 'Sans nom'}</div>
                          <div className="text-xs text-gray-500">Police: {ind.numero_police || 'N/A'} - Prime: {Math.round(ind.prime_annuelle || 0).toLocaleString('fr-FR')} FCFA</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {indClientSearch && indClientSuggestions.length === 0 && showIndClientSuggestions && (
                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg px-3 py-2 text-sm text-gray-500">
                      Aucun client trouvé
                    </div>
                  )}
                </div>

                {/* Montant */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Montant (FCFA) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="montant"
                    value={indForm.montant}
                    onChange={handleIndFormChange}
                    className="w-full border px-3 py-2 rounded"
                    step="1"
                    onKeyPress={(e) => {
                      // Bloquer uniquement la saisie de point, virgule et notation scientifique
                      if (e.key === '.' || e.key === ',' || e.key === 'e' || e.key === 'E') {
                        e.preventDefault();
                      }
                    }}
                    required
                  />
                </div>

                {/* Date de paiement (format court Jan 25) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date de paiement <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="date_paiement"
                    value={indForm.date_paiement}
                    onChange={handleIndFormChange}
                    className="w-full border px-3 py-2 rounded"
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Affichée: {formatDateShort(indForm.date_paiement)}
                  </p>
                </div>

                {/* Date d'enregistrement */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date d'enregistrement <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="date_enregistrement"
                    value={indForm.date_enregistrement}
                    onChange={handleIndFormChange}
                    className="w-full border px-3 py-2 rounded bg-green-50"
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Date du jour par défaut
                  </p>
                </div>

                {/* Type de paiement */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Type de paiement <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="type_paiement"
                    value={indForm.type_paiement}
                    onChange={handleIndFormChange}
                    className="w-full border px-3 py-2 rounded"
                    required
                  >
                    {IND_TYPES_PAIEMENT.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>

                {/* Banque (si BANQUE ou CHEQUE) */}
                {(indForm.type_paiement === 'BANQUE' || indForm.type_paiement === 'CHEQUE') && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Banque {indForm.type_paiement === 'CHEQUE' && <span className="text-red-500">*</span>}
                    </label>
                    <select
                      name="banque"
                      value={indForm.banque}
                      onChange={handleIndFormChange}
                      className="w-full border px-3 py-2 rounded"
                      required={indForm.type_paiement === 'CHEQUE'}
                    >
                      <option value="">-- Sélectionner une banque --</option>
                      {indBanques.map((b, i) => (
                        <option key={i} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Référence (si REFERENCE) */}
                {indForm.type_paiement === 'REFERENCE' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Type de référence <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="reference"
                      value={indForm.reference}
                      onChange={handleIndFormChange}
                      className="w-full border px-3 py-2 rounded"
                      required={indForm.type_paiement === 'REFERENCE'}
                    >
                      <option value="">-- Sélectionner un type --</option>
                      {IND_TYPES_REFERENCE.map(t => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Numéro de chèque (si CHEQUE) */}
                {indForm.type_paiement === 'CHEQUE' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Numéro de chèque <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="numero_cheque"
                      value={indForm.numero_cheque}
                      onChange={handleIndFormChange}
                      className="w-full border px-3 py-2 rounded"
                      placeholder="Numéro du chèque"
                      required={indForm.type_paiement === 'CHEQUE'}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={closeIndModal}
                  className="px-4 py-2 border rounded hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700"
                >
                  Enregistrer le paiement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ajout/Édition */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4">
          <div className="absolute inset-0 bg-black/40" onClick={closeModal} />
          <div className="relative bg-white rounded-lg shadow-lg w-full max-w-4xl my-8 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-3 border-b bg-white rounded-t-lg">
              <h3 className="text-lg font-semibold">
                {editingPaiement ? 'Modifier le paiement' : 'Nouveau paiement'}
              </h3>
              <button onClick={closeModal} className="text-gray-500 hover:text-gray-700">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
              <div className="p-6 space-y-4">
                {/* Filtres */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Filtre Type */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Filtrer par type
                    </label>
                    <select
                      className="w-full border px-3 py-2 rounded bg-blue-50"
                      value={modalTypeFilter}
                      onChange={e => {
                        setModalTypeFilter(e.target.value);
                        // Réinitialiser la société et facture si on change de type
                        setModalSocieteFilter('');
                        setModalSocieteSearch('');
                        setFormData(prev => ({ ...prev, facture_id: '' }));
                      }}
                    >
                      <option value="">-- Tous les types --</option>
                      {/* Générer dynamiquement les types uniques depuis les sociétés */}
                      {Array.from(new Set(societes.map(s => s.type).filter(Boolean)))
                        .sort()
                        .map(type => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                    </select>
                  </div>

                  {/* Filtre Société */}
                  <div className="relative">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Filtrer par société
                    </label>
                    <input
                      type="text"
                      className="w-full border px-3 py-2 rounded bg-blue-50"
                      placeholder="Tapez pour rechercher..."
                      value={modalSocieteSearch}
                      onChange={e => {
                        setModalSocieteSearch(e.target.value);
                        setShowModalSocieteSuggestions(true);
                        // Réinitialiser le filtre si le texte change
                        if (!e.target.value) {
                          setModalSocieteFilter('');
                          setFormData(prev => ({ ...prev, facture_id: '' }));
                        }
                      }}
                      onFocus={() => {
                        if (modalSocieteSearch) {
                          setShowModalSocieteSuggestions(true);
                        }
                      }}
                      onBlur={() => {
                        // Délai pour permettre le clic sur une suggestion
                        setTimeout(() => setShowModalSocieteSuggestions(false), 200);
                      }}
                    />
                    {/* Liste des suggestions */}
                    {showModalSocieteSuggestions && modalSocieteSuggestions.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        {modalSocieteSuggestions.map(s => (
                          <div
                            key={s.id}
                            className="px-3 py-2 hover:bg-blue-50 cursor-pointer text-sm"
                            onClick={() => {
                              setModalSocieteFilter(String(s.id));
                              setModalSocieteSearch(s.nom || '');
                              setShowModalSocieteSuggestions(false);
                              // Réinitialiser la facture sélectionnée
                              setFormData(prev => ({ ...prev, facture_id: '' }));
                            }}
                          >
                            {s.nom} {s.type ? `(${s.type})` : ''}
                          </div>
                        ))}
                      </div>
                    )}
                    {modalSocieteSearch && modalSocieteSuggestions.length === 0 && showModalSocieteSuggestions && (
                      <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg px-3 py-2 text-sm text-gray-500">
                        Aucune société trouvée
                      </div>
                    )}
                  </div>
                </div>

                {/* Facture - Tableau scrollable */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Facture {(() => {
                      const selectedSociete = societes.find(s => String(s.id) === String(modalSocieteFilter));
                      const isADefinir = selectedSociete?.nom === 'A DEFINIR';
                      return isADefinir ? '' : <span className="text-red-500">*</span>;
                    })()}
                  </label>
                  
                  {(() => {
                    const selectedSociete = societes.find(s => String(s.id) === String(modalSocieteFilter));
                    const isADefinir = selectedSociete?.nom === 'A DEFINIR';
                    
                    const facturesFiltered = factures
                      .filter(f => {
                        // Exclure les factures avec montant 0
                        const montantFacture = parseFloat(f.montant || 0);
                        if (montantFacture <= 0) return false;
                        
                        // Filtre par société si sélectionné
                        if (modalSocieteFilter && String(f.societe_id) !== String(modalSocieteFilter)) return false;
                        // Filtre par type si sélectionné (et pas de société spécifique)
                        if (modalTypeFilter && !modalSocieteFilter) {
                          const soc = societes.find(s => s.id === parseInt(f.societe_id));
                          if (soc?.type !== modalTypeFilter) return false;
                        }
                        
                        // Calculer le solde restant
                        const totalPaye = paiements
                          .filter(p => parseInt(p.facture_id) === parseInt(f.id))
                          .reduce((sum, p) => sum + parseFloat(p.montant_paye || 0), 0);
                        const solde = montantFacture - totalPaye;
                        
                        // Exclure les factures avec solde 0 ou négatif (sauf en mode édition)
                        if (!editingPaiement && solde <= 0) return false;
                        
                        return true;
                      })
                      .map(f => {
                        const soc = societes.find(s => s.id === parseInt(f.societe_id));
                        const totalPaye = paiements
                          .filter(p => parseInt(p.facture_id) === parseInt(f.id))
                          .reduce((sum, p) => sum + parseFloat(p.montant_paye || 0), 0);
                        const solde = parseFloat(f.montant || 0) - totalPaye;
                        return {
                          ...f,
                          soc,
                          totalPaye,
                          solde,
                          dateObj: new Date(f.date_facture)
                        };
                      })
                      .sort((a, b) => {
                        // Tri prioritaire: factures non payées d'abord
                        const aEstNonPayee = a.totalPaye === 0 ? 1 : 0;
                        const bEstNonPayee = b.totalPaye === 0 ? 1 : 0;
                        if (aEstNonPayee !== bEstNonPayee) return bEstNonPayee - aEstNonPayee;
                        
                        // Tri secondaire: par date décroissante (plus récente en premier)
                        return b.dateObj - a.dateObj;
                      });

                    if (facturesFiltered.length === 0 && !isADefinir) {
                      return <p className="text-xs text-amber-600 mb-2">Aucune facture impayée pour cette sélection</p>;
                    }

                    if (isADefinir) {
                      return <p className="text-xs text-blue-600 mb-2">✓ Pour la société A DEFINIR, la facture est optionnelle</p>;
                    }

                    return (
                      <div className="border rounded max-h-48 overflow-y-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 sticky top-0">
                            <tr>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-500"></th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-500">ID</th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-500">Société</th>
                              <th className="px-2 py-2 text-right text-xs font-medium text-gray-500">Montant</th>
                              <th className="px-2 py-2 text-right text-xs font-medium text-gray-500">Reste</th>
                              <th className="px-2 py-2 text-left text-xs font-medium text-gray-500">Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {facturesFiltered.map(item => (
                              <tr 
                                key={item.id}
                                onClick={() => {
                                  setFormData(prev => ({ ...prev, facture_id: String(item.id) }));
                                  // Auto-remplir la date de paiement
                                  const dateFacture = new Date(item.date_facture);
                                  const premierJourMois = new Date(dateFacture.getFullYear(), dateFacture.getMonth(), 1);
                                  setFormData(prev => ({ 
                                    ...prev, 
                                    facture_id: String(item.id),
                                    date_paiement: premierJourMois.toISOString().slice(0, 10)
                                  }));
                                }}
                                className={`cursor-pointer hover:bg-blue-50 ${formData.facture_id === String(item.id) ? 'bg-blue-100' : ''}`}
                              >
                                <td className="px-2 py-2">
                                  <input 
                                    type="radio" 
                                    name="facture_selection" 
                                    checked={formData.facture_id === String(item.id)}
                                    onChange={() => {}}
                                    className="cursor-pointer"
                                  />
                                </td>
                                <td className="px-2 py-2 text-gray-700">#{item.id}</td>
                                <td className="px-2 py-2 text-gray-900 font-medium">{item.soc?.nom || `Société ${item.societe_id}`}</td>
                                <td className="px-2 py-2 text-right text-gray-700">{formatMontant(item.montant)}</td>
                                <td className={`px-2 py-2 text-right font-semibold ${item.totalPaye === 0 ? 'text-red-600' : 'text-orange-600'}`}>
                                  {item.totalPaye === 0 && '🔴 '}
                                  {item.totalPaye > 0 && item.totalPaye < item.montant && '🟡 '}
                                  {formatMontant(item.solde)}
                                </td>
                                <td className="px-2 py-2 text-gray-600">{formatDateShort(item.date_facture)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>

                {/* Reste du formulaire en 2 colonnes pour gagner de l'espace */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Montant payé */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Montant payé <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="1"
                      required
                      className="w-full border px-3 py-2 rounded"
                      value={formData.montant_paye}
                      onChange={e => setFormData(prev => ({ ...prev, montant_paye: e.target.value }))}
                      onKeyPress={(e) => {
                        // Bloquer uniquement la saisie de point, virgule et notation scientifique
                        if (e.key === '.' || e.key === ',' || e.key === 'e' || e.key === 'E') {
                          e.preventDefault();
                        }
                      }}
                      placeholder="0"
                    />
                  </div>

                  {/* Référence (Mode de paiement) */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Référence
                    </label>
                    <select
                      className="w-full border px-3 py-2 rounded"
                      value={formData.reference}
                      onChange={e => {
                        setFormData(prev => ({ ...prev, reference: e.target.value }));
                        if (e.target.value !== 'CHEQUE') {
                          setFormData(prev => ({ ...prev, numero_cheque: '' }));
                        }
                      }}
                    >
                      <option value="">-- Sélectionner --</option>
                      {listesOptions.references.map(ref => (
                        <option key={ref} value={ref}>{ref}</option>
                      ))}
                    </select>
                  </div>

                  {/* Numéro de chèque si CHEQUE */}
                  {formData.reference === 'CHEQUE' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Numéro chèque <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required={formData.reference === 'CHEQUE'}
                        className="w-full border px-3 py-2 rounded"
                        value={formData.numero_cheque}
                        onChange={e => setFormData(prev => ({ ...prev, numero_cheque: e.target.value }))}
                        placeholder="Ex: 1234567"
                      />
                    </div>
                  )}

                  {/* Banque */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Banque
                    </label>
                    <select
                      className="w-full border px-3 py-2 rounded"
                      value={formData.banque}
                      onChange={e => setFormData(prev => ({ ...prev, banque: e.target.value }))}
                    >
                      <option value="">-- Sélectionner --</option>
                      {listesOptions.banques.map(banque => (
                        <option key={banque} value={banque}>{banque}</option>
                      ))}
                    </select>
                  </div>

                  {/* Date paiement */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date paiement <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      readOnly
                      className="w-full border px-3 py-2 rounded bg-gray-100"
                      value={formData.date_paiement}
                      title="Définie automatiquement"
                    />
                  </div>

                  {/* Date enregistrement */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date enreg.
                    </label>
                    <input
                      type="date"
                      className="w-full border px-3 py-2 rounded bg-green-50"
                      value={formData.date_enregistr_paiement}
                      onChange={e => setFormData(prev => ({ ...prev, date_enregistr_paiement: e.target.value }))}
                    />
                  </div>
                </div>

                {/* Régularisation */}
                <div className="mt-3 pt-3 border-t">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.est_regularisation}
                      onChange={e => setFormData(prev => ({ ...prev, est_regularisation: e.target.checked }))}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <span className="text-sm font-medium text-gray-700">Marquer comme régularisation</span>
                  </label>
                  <p className="mt-1 text-xs text-gray-500 ml-6">
                    Utilisez cette option pour annuler un paiement incorrect (montant négatif) ou corriger une erreur d'enregistrement.
                  </p>
                </div>
              </div>

              {/* Boutons */}
              <div className="flex items-center justify-end gap-3 px-6 py-3 border-t bg-gray-50">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 border rounded hover:bg-gray-100"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  {editingPaiement ? 'Mettre à jour' : 'Ajouter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Gestion des listes */}
      {showListesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowListesModal(false)} />
          <div className="relative bg-white rounded-lg shadow-lg w-full max-w-2xl my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 bg-white rounded-t-lg z-10">
              <h3 className="text-lg font-semibold">Gérer les listes Référence et Banque</h3>
              <button onClick={() => setShowListesModal(false)} className="text-gray-500 hover:text-gray-700">✕</button>
            </div>

            <div className="p-6 space-y-6 max-h-[calc(100vh-12rem)] overflow-y-auto">
              {/* Section Références */}
              <div>
                <h4 className="text-md font-semibold text-gray-800 mb-3">Modes de paiement (Référence)</h4>
                
                {/* Ajouter une référence */}
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    className="flex-1 border px-3 py-2 rounded"
                    placeholder="Nouvelle référence (ex: VIREMENT)"
                    value={newReference}
                    onChange={e => setNewReference(e.target.value)}
                    onKeyPress={e => e.key === 'Enter' && addReference()}
                  />
                  <button
                    onClick={addReference}
                    className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                  >
                    + Ajouter
                  </button>
                </div>

                {/* Liste des références */}
                <div className="space-y-2">
                  {listesOptions.references.map(ref => (
                    <div key={ref} className="flex items-center justify-between bg-gray-50 px-4 py-2 rounded">
                      <span className="font-medium">{ref}</span>
                      <button
                        onClick={() => removeReference(ref)}
                        className="text-red-600 hover:text-red-800 px-2 py-1"
                        title="Supprimer"
                      >
                        🗑️
                      </button>
                    </div>
                  ))}
                  {listesOptions.references.length === 0 && (
                    <p className="text-sm text-gray-500 italic">Aucune référence définie</p>
                  )}
                </div>
              </div>

              {/* Section Banques */}
              <div>
                <h4 className="text-md font-semibold text-gray-800 mb-3">Banques</h4>
                
                {/* Ajouter une banque */}
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    className="flex-1 border px-3 py-2 rounded"
                    placeholder="Nouvelle banque (ex: SGBCI1)"
                    value={newBanque}
                    onChange={e => setNewBanque(e.target.value)}
                    onKeyPress={e => e.key === 'Enter' && addBanque()}
                  />
                  <button
                    onClick={addBanque}
                    className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                  >
                    + Ajouter
                  </button>
                </div>

                {/* Liste des banques */}
                <div className="space-y-2">
                  {listesOptions.banques.map(banque => (
                    <div key={banque} className="flex items-center justify-between bg-gray-50 px-4 py-2 rounded">
                      <span className="font-medium">{banque}</span>
                      <button
                        onClick={() => removeBanque(banque)}
                        className="text-red-600 hover:text-red-800 px-2 py-1"
                        title="Supprimer"
                      >
                        🗑️
                      </button>
                    </div>
                  ))}
                  {listesOptions.banques.length === 0 && (
                    <p className="text-sm text-gray-500 italic">Aucune banque définie</p>
                  )}
                </div>
              </div>
            </div>

            {/* Bouton fermer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t sticky bottom-0 bg-white">
              <button
                onClick={() => setShowListesModal(false)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmation personnalisé */}
      {confirmDialog.show && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={hideConfirmDialog} />
          <div className="relative bg-white rounded-lg shadow-xl w-full max-w-md p-6 animate-fadeIn">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                <span className="text-2xl">❓</span>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Confirmation</h3>
                <p className="text-gray-700 whitespace-pre-line">{confirmDialog.message}</p>
              </div>
            </div>
            
            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={hideConfirmDialog}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 text-gray-700"
              >
                Annuler
              </button>
              <button
                onClick={handleConfirm}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal d'export Excel */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowExportModal(false)} />
          <div className="relative bg-white rounded-lg shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Exporter vers Excel</h3>
              <button onClick={() => setShowExportModal(false)} className="text-gray-500 hover:text-gray-700">✕</button>
            </div>

            <div className="space-y-4">
              {/* Choix du mode d'export */}
              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="exportMode"
                    value="selection"
                    checked={exportMode === 'selection'}
                    onChange={() => setExportMode('selection')}
                    disabled={selectedPaiements.length === 0}
                  />
                  <span>
                    Exporter la sélection {selectedPaiements.length > 0 && (
                      <span className="ml-1 text-xs text-gray-500">({selectedPaiements.length} ligne{selectedPaiements.length>1?'s':''})</span>
                    )}
                  </span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="exportMode"
                    value="filtered"
                    checked={exportMode === 'filtered'}
                    onChange={() => setExportMode('filtered')}
                  />
                  <span>
                    Exporter les lignes visibles (filtres actifs) {paiementsFiltered.length > 0 && (
                      <span className="ml-1 text-xs text-gray-500">({paiementsFiltered.length} ligne{paiementsFiltered.length>1?'s':''})</span>
                    )}
                  </span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="exportMode"
                    value="dates"
                    checked={exportMode === 'dates'}
                    onChange={() => setExportMode('dates')}
                  />
                  <span>Exporter par plage de dates (Date d'enregistrement)</span>
                </label>
              </div>

              {exportMode === 'dates' && (
                <>
                  {/* Date début */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date de début <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      className="w-full border px-3 py-2 rounded"
                      value={exportDateDebut}
                      onChange={e => setExportDateDebut(e.target.value)}
                    />
                  </div>

                  {/* Date fin */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date de fin <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      className="w-full border px-3 py-2 rounded"
                      value={exportDateFin}
                      onChange={e => setExportDateFin(e.target.value)}
                    />
                  </div>
                </>
              )}

              {exportMode === 'dates' ? (
                <div className="bg-blue-50 border border-blue-200 rounded p-3">
                  <p className="text-xs text-blue-800">
                    💡 L'export inclura tous les paiements enregistrés entre ces deux dates.
                  </p>
                </div>
              ) : exportMode === 'selection' ? (
                <div className="bg-green-50 border border-green-200 rounded p-3">
                  <p className="text-xs text-green-800">
                    💡 L'export portera uniquement sur les {selectedPaiements.length} ligne{selectedPaiements.length>1?'s':''} sélectionnée{selectedPaiements.length>1?'s':''}.
                  </p>
                </div>
              ) : (
                <div className="bg-purple-50 border border-purple-200 rounded p-3">
                  <p className="text-xs text-purple-800">
                    💡 L'export portera sur les {paiementsFiltered.length} ligne{paiementsFiltered.length>1?'s':''} visible{paiementsFiltered.length>1?'s':''} selon les filtres actifs (recherche, type, année, mois).
                  </p>
                </div>
              )}
            </div>

            {/* Boutons */}
            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 border rounded hover:bg-gray-50"
              >
                Annuler
              </button>
              <button
                onClick={exportToExcel}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                📊 Exporter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

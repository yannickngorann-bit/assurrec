import React, { useEffect, useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import api from '../services/api';
import { canEdit } from '../utils/auth';

export default function IndividuelPage() {
  const userCanEdit = canEdit();
  const [loading, setLoading] = useState(true);
  const [individuels, setIndividuels] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [showBanqueManager, setShowBanqueManager] = useState(false);
  const [banques, setBanques] = useState([]);
  const [newBanque, setNewBanque] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    banque: '',
    numero_police: '',
    nom_client: '',
    prime_annuelle: ''
  });
  const [toast, setToast] = useState({ show: false, message: '', type: '' });
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState([]);
  const [importMode, setImportMode] = useState('add'); // 'add' ou 'replace'
  const [selectedBanque, setSelectedBanque] = useState(''); // Banque choisie par l'utilisateur
  const [importStep, setImportStep] = useState(1); // 1: choisir banque, 2: aperçu
  // Suivi d'import
  const [importUploading, setImportUploading] = useState(false);
  const [importProgress, setImportProgress] = useState(0); // 0-100
  const [importResult, setImportResult] = useState(null); // { type: 'success'|'error', message: string }
  const [importPaused, setImportPaused] = useState(false);
  const [importProcessed, setImportProcessed] = useState(0); // Nombre de lignes traitées
  const [importTotal, setImportTotal] = useState(0); // Total de lignes à traiter
  const importCancelledRef = useRef(false);
  const importPausedRef = useRef(false);
  const csvFileRef = useRef(null); // Pour stocker le fichier CSV brut pour parsing streaming
  const isCSVImportRef = useRef(false); // Pour savoir si c'est un CSV

  const showToast = (message, type = 'info', duration = 3000) => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: '' }), duration);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const resIndiv = await api.get('/individuels');
      setIndividuels(resIndiv.data || []);
      
      // Extraire les banques uniques des individuels existants
      const uniqueBanques = [...new Set((resIndiv.data || []).map(i => i.banque).filter(Boolean))];
      setBanques(uniqueBanques.sort());
    } catch (error) {
      console.error('Erreur chargement données individuelles:', error);
      showToast('Erreur de chargement des données', 'error', 5000);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setFormData({
      banque: '',
      numero_police: '',
      nom_client: '',
      prime_annuelle: ''
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleAddBanque = () => {
    if (newBanque.trim() && !banques.includes(newBanque.trim())) {
      setBanques([...banques, newBanque.trim()].sort());
      setNewBanque('');
    }
  };

  const handleDeleteBanque = (banque) => {
    if (window.confirm(`Supprimer la banque "${banque}" ?`)) {
      setBanques(banques.filter(b => b !== banque));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const payload = {
        banque: formData.banque,
        numero_police: formData.numero_police,
        nom_client: formData.nom_client,
        prime_annuelle: formData.prime_annuelle ? parseFloat(formData.prime_annuelle) : null
      };

      if (editingId) {
        await api.put(`/individuels/${editingId}`, payload);
        setIndividuels(prev => prev.map(ind => ind.id === editingId ? { ...ind, ...payload } : ind));
        showToast('✓ Client modifié avec succès', 'success');
      } else {
        const res = await api.post('/individuels', payload);
        const created = { id: res.data.insertedId, ...payload };
        setIndividuels(prev => [...prev, created]);
        showToast('✓ Client créé avec succès', 'success');
      }
      
      resetForm();
    } catch (error) {
      console.error('Erreur enregistrement client:', error);
      const msg = error?.response?.data?.error?.sqlMessage || error?.response?.data?.error || error.message || 'Erreur';
      showToast('Erreur : ' + msg, 'error', 5000);
    }
  };

  const handleEdit = (individuel) => {
    setFormData({
      banque: individuel.banque || '',
      numero_police: individuel.numero_police || '',
      nom_client: individuel.nom_client || '',
      prime_annuelle: individuel.prime_annuelle ? individuel.prime_annuelle.toString() : ''
    });
    setEditingId(individuel.id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/individuels/${id}`);
      setIndividuels(prev => prev.filter(ind => ind.id !== id));
      setConfirmDelete(null);
      showToast('✓ Client supprimé avec succès', 'success');
    } catch (error) {
      console.error('Erreur suppression:', error);
      showToast('Erreur de suppression', 'error', 5000);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleExport = () => {
    const headers = ['Banque', 'Nº de police', 'Client', 'Prime'];
    const rows = filteredIndividuels.map(ind => [
      ind.banque || '',
      ind.numero_police || '',
      ind.nom_client || '',
      ind.prime_annuelle ? Math.round(ind.prime_annuelle) : ''
    ]);
    
    const ws = XLSX.utils.aoa_to_sheet([
      ['Liste des Clients Individuels'],
      [],
      headers,
      ...rows
    ]);
    
    ws['!cols'] = [
      { wch: 25 }, // Banque
      { wch: 18 }, // Nº de police
      { wch: 30 }, // Client
      { wch: 15 }  // Prime
    ];
    
    XLSX.utils.sheet_add_aoa(ws, [['Liste des Clients Individuels']], { origin: 'A1' });
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }];
    
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Clients Individuels');
    XLSX.writeFile(wb, 'Clients_Individuels.xlsx');
  };

  // Fonction utilitaire pour parser les données Excel/CSV
  const parseExcelData = (jsonData) => {
    console.log('[IMPORT] Début du parsing, total de lignes:', jsonData.length);
    console.log('[IMPORT] Premières 3 lignes brutes:', jsonData.slice(0, 3));
    
    const parsedData = [];
    let skippedRows = 0;
    let emptyRows = 0;
    let headerRows = 0;
    let dataRows = 0;
    
    const isHeaderLike = (val, needles) => {
      if (val == null) return false;
      const s = String(val).trim().toUpperCase();
      return needles.some((n) => s.includes(n));
    };
    
    let startRow = 0;
    let primeColumnIndex = 17; // Par défaut colonne R
    
    if (jsonData.length > 0) {
      const firstRow = jsonData[0];
      const hasHeader = firstRow && (
        isHeaderLike(firstRow[1], ['AGPOLNUM', 'POLICE', 'POLNUM']) ||
        isHeaderLike(firstRow[5], ['AGONAME', 'CLIENT', 'NOM']) ||
        isHeaderLike(firstRow[17], ['AGMODEPREM', 'PRIME', 'MODEPREM'])
      );
      if (hasHeader) {
        startRow = 1;
        headerRows = 1;
        for (let colIndex = 0; colIndex < firstRow.length; colIndex++) {
          if (isHeaderLike(firstRow[colIndex], ['AGMODEPREM', 'PRIME', 'MODEPREM'])) {
            primeColumnIndex = colIndex;
            break;
          }
        }
      }
    }
    
    for (let i = startRow; i < jsonData.length; i++) {
      const row = jsonData[i];
      if (!row || row.length === 0 || row.every(cell => cell == null || cell === '')) {
        emptyRows++;
        continue;
      }
      const rawPolice = row[1];
      const rawClient = row[5];
      const prime_raw = row[primeColumnIndex];
      const numero_police = rawPolice != null && rawPolice !== '' ? String(rawPolice).trim() : '';
      const nom_client = rawClient != null && rawClient !== '' ? String(rawClient).trim() : '';
      let prime_annuelle = null;
      if (prime_raw !== undefined && prime_raw !== null && prime_raw !== '') {
        const primeStr = String(prime_raw).replace(/[^\u0000-9.-]/g, '');
        const primeNum = parseFloat(primeStr);
        if (!isNaN(primeNum)) {
          prime_annuelle = primeNum;
        }
      }
      if (!numero_police || !nom_client) {
        skippedRows++;
        continue;
      }
      parsedData.push({
        numero_police,
        nom_client,
        prime_annuelle
      });
      dataRows++;
    }
    
    console.log('[IMPORT] Résultat:', parsedData.length, 'clients valides,', skippedRows, 'lignes ignorées');
    console.log(`[IMPORT] Détails: ${emptyRows} lignes vides, ${headerRows} lignes d'en-tête, ${skippedRows} lignes sans N° Police ou Nom`);
    
    if (skippedRows > 0 && parsedData.length > 0) {
      showToast(`${parsedData.length} lignes détectées. ${skippedRows} ligne(s) ignorée(s).`, 'info', 4000);
    }
    
    return parsedData;
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    console.log('[IMPORT] Fichier sélectionné:', file.name, 'Type:', file.type, 'Taille:', file.size, 'bytes');
    
    // Stocker le fichier pour le streaming plus tard
    csvFileRef.current = file;
    
    // Détection du format CSV
    if (file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv') {
      console.log('[IMPORT] Fichier CSV détecté. Utilisation de Papa.parse en mode preview.');
      isCSVImportRef.current = true;
      
      // Parser seulement les 1000 premières lignes pour l'aperçu
      Papa.parse(file, {
        preview: 1000, // Lire max 1000 lignes pour l'aperçu
        header: false,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            const jsonData = results.data;
            console.log('[IMPORT] Preview CSV parsé:', jsonData.length, 'lignes');
            console.log('[IMPORT] Premières 3 lignes CSV:', jsonData.slice(0, 3));
            
            // Appliquer le parsing comme avant
            const parsedData = parseExcelData(jsonData);
            
            if (parsedData.length === 0) {
              showToast('Aucune donnée valide trouvée. Vérifiez que les colonnes B (N° Police) et F (Nom Client) contiennent des données.', 'error', 5000);
              return;
            }
            
            // Afficher un avertissement si plus de 1000 lignes
            if (jsonData.length >= 1000) {
              showToast(`Aperçu limité aux 1000 premières lignes. Le fichier complet sera traité lors de l'import.`, 'info', 4000);
            }
            
            setImportPreview(parsedData);
            setImportFile(file);
            setImportStep(1);
            setShowImportModal(true);
            setImportUploading(false);
            setImportProgress(0);
            setImportResult(null);
            setImportPaused(false);
            setImportProcessed(0);
            setImportTotal(0);
            importCancelledRef.current = false;
            importPausedRef.current = false;
          } catch (error) {
            console.error('Erreur parsing CSV:', error);
            showToast('Erreur lors du parsing du fichier CSV: ' + error.message, 'error', 5000);
          }
        },
        error: (error) => {
          console.error('Erreur Papa.parse:', error);
          showToast('Erreur lors de la lecture du fichier CSV: ' + error.message, 'error', 5000);
        }
      });
      return;
    }
    
    // Pour les fichiers Excel, utiliser XLSX comme avant
    isCSVImportRef.current = false;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target.result);
        console.log('[IMPORT] Données brutes lues:', data.length, 'bytes');
        const workbook = XLSX.read(data, { 
          type: 'array', 
          cellDates: true, 
          cellNF: false, 
          cellText: false, 
          raw: true,
          sheetRows: 50000, // Limiter à 50000 lignes max pour éviter plantage
          dense: false
        });
        console.log('[IMPORT] Workbook chargé, nombre de feuilles:', workbook.SheetNames.length);
        console.log('[IMPORT] Nom des feuilles:', workbook.SheetNames);
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        console.log('[IMPORT] Feuille sélectionnée:', workbook.SheetNames[0]);
        console.log('[IMPORT] Plage de la feuille:', worksheet ? worksheet['!ref'] : undefined);
        
        if (worksheet) {
          const cellKeys = Object.keys(worksheet).filter(k => k !== '!ref' && k !== '!margins');
          console.log('[IMPORT] Nombre de cellules détectées:', cellKeys.length);
          console.log('[IMPORT] Premières clés de cellules:', cellKeys.slice(0, 10));
        }
        
        let jsonData = [];
        if (worksheet) {
          jsonData = XLSX.utils.sheet_to_json(worksheet, { 
            header: 1, 
            defval: null, 
            blankrows: false, 
            raw: true,
            range: 0
          });
        }
        
        if (jsonData && jsonData.length > 0) {
          console.log('[IMPORT] Première ligne (en-tête):', jsonData[0]);
        } else {
          console.log('[IMPORT] jsonData vide ou non défini');
        }
        
        // Appliquer le parsing
        const parsedData = parseExcelData(jsonData);
        
        if (parsedData.length === 0) {
          showToast('Aucune donnée valide trouvée. Vérifiez que les colonnes B (N° Police) et F (Nom Client) contiennent des données.', 'error', 5000);
          return;
        }
        
        setImportPreview(parsedData);
        setImportFile(file);
        setImportStep(1);
        setShowImportModal(true);
        setImportUploading(false);
        setImportProgress(0);
        setImportResult(null);
        setImportPaused(false);
        setImportProcessed(0);
        setImportTotal(0);
        importCancelledRef.current = false;
        importPausedRef.current = false;
      } catch (error) {
        console.error('Erreur lecture Excel:', error);
        showToast('Erreur lors de la lecture du fichier Excel: ' + error.message, 'error', 5000);
      }
    };
    
    reader.readAsArrayBuffer(file);
  };

  const handleImport = async () => {
    if (importPreview.length === 0 || importUploading) return;

    try {
      setImportUploading(true);
      setImportProgress(0);
      setImportResult(null);
      setImportPaused(false);
      setImportProcessed(0);
      importCancelledRef.current = false;
      importPausedRef.current = false;
      
      if (importMode === 'replace') {
        await api.delete('/individuels/all/confirm');
      }

      // Si c'est un CSV, utiliser le streaming
      if (isCSVImportRef.current && csvFileRef.current) {
        await handleCSVStreamingImport();
      } else {
        // Sinon, utiliser l'import batch classique
        await handleBatchImport(importPreview);
      }
    } catch (error) {
      if (importCancelledRef.current) {
        setImportResult({ type: 'error', message: 'Import annulé par l\'utilisateur' });
        showToast('Import annulé', 'info', 3000);
      } else {
        console.error('Erreur import:', error);
        const msg = error?.response?.data?.error || error.message || 'Erreur';
        setImportResult({ type: 'error', message: 'Erreur import : ' + msg });
        showToast('Erreur import : ' + msg, 'error', 5000);
      }
    } finally {
      setImportUploading(false);
      setImportPaused(false);
    }
  };

  const handleBatchImport = async (dataToImport) => {
    const clientsToImport = selectedBanque
      ? dataToImport.map(client => ({ ...client, banque: selectedBanque }))
      : [...dataToImport];

    const total = clientsToImport.length;
    setImportTotal(total);
    const batchSize = 50;
    let imported = 0;
    
    for (let i = 0; i < clientsToImport.length; i += batchSize) {
      // Vérifier si l'import est annulé
      if (importCancelledRef.current) {
        throw new Error('Import annulé');
      }
      
      // Vérifier si l'import est en pause
      while (importPausedRef.current) {
        await new Promise(resolve => setTimeout(resolve, 500));
        if (importCancelledRef.current) {
          throw new Error('Import annulé');
        }
      }
      
      const batch = clientsToImport.slice(i, i + batchSize);
      await api.post('/individuels/batch/import', { clients: batch });
      imported += batch.length;
      setImportProcessed(imported);
      setImportProgress(Math.min(100, Math.round((imported / total) * 100)));
    }

    const okMsg = selectedBanque
      ? `✓ ${imported} client(s) importé(s) avec succès dans la banque "${selectedBanque}"`
      : `✓ ${imported} client(s) importé(s) avec succès`;
    setImportResult({ type: 'success', message: okMsg });
    showToast(okMsg, 'success', 4000);

    // Recharger la liste
    await loadData();
  };

  const handleCSVStreamingImport = async () => {
    return new Promise((resolve, reject) => {
      const buffer = [];
      const batchSize = 200;
      let lineCount = 0;
      let imported = 0;
      let startRow = 0;
      let primeColumnIndex = 17;
      let totalEstimated = 0;

      Papa.parse(csvFileRef.current, {
        header: false,
        skipEmptyLines: true,
        step: async (row, parser) => {
          // Vérifier annulation
          if (importCancelledRef.current) {
            parser.abort();
            reject(new Error('Import annulé'));
            return;
          }

          // Vérifier pause
          if (importPausedRef.current) {
            parser.pause();
            // Attendre la reprise
            const interval = setInterval(() => {
              if (!importPausedRef.current) {
                clearInterval(interval);
                parser.resume();
              }
              if (importCancelledRef.current) {
                clearInterval(interval);
                parser.abort();
                reject(new Error('Import annulé'));
              }
            }, 500);
            return;
          }

          lineCount++;
          
          // Détecter l'en-tête sur la première ligne
          if (lineCount === 1) {
            const firstRow = row.data;
            const isHeaderLike = (val, needles) => {
              if (val == null) return false;
              const s = String(val).trim().toUpperCase();
              return needles.some((n) => s.includes(n));
            };
            const hasHeader = firstRow && (
              isHeaderLike(firstRow[1], ['AGPOLNUM', 'POLICE', 'POLNUM']) ||
              isHeaderLike(firstRow[5], ['AGONAME', 'CLIENT', 'NOM']) ||
              isHeaderLike(firstRow[17], ['AGMODEPREM', 'PRIME', 'MODEPREM'])
            );
            if (hasHeader) {
              startRow = 1;
              for (let colIndex = 0; colIndex < firstRow.length; colIndex++) {
                if (isHeaderLike(firstRow[colIndex], ['AGMODEPREM', 'PRIME', 'MODEPREM'])) {
                  primeColumnIndex = colIndex;
                  break;
                }
              }
              return; // Skip header
            }
          }

          if (lineCount <= startRow) return;

          // Parser la ligne
          const cells = row.data;
          if (!cells || cells.length === 0 || cells.every(cell => cell == null || cell === '')) {
            return;
          }

          const rawPolice = cells[1];
          const rawClient = cells[5];
          const prime_raw = cells[primeColumnIndex];
          const numero_police = rawPolice != null && rawPolice !== '' ? String(rawPolice).trim() : '';
          const nom_client = rawClient != null && rawClient !== '' ? String(rawClient).trim() : '';
          
          if (!numero_police || !nom_client) return;

          let prime_annuelle = null;
          if (prime_raw !== undefined && prime_raw !== null && prime_raw !== '') {
            const primeStr = String(prime_raw).replace(/[^\u0000-9.-]/g, '');
            const primeNum = parseFloat(primeStr);
            if (!isNaN(primeNum)) {
              prime_annuelle = primeNum;
            }
          }

          const client = {
            numero_police,
            nom_client,
            prime_annuelle,
            ...(selectedBanque ? { banque: selectedBanque } : {})
          };

          buffer.push(client);

          // Envoyer le batch quand il est plein
          if (buffer.length >= batchSize) {
            parser.pause();
            try {
              await api.post('/individuels/batch/import', { clients: buffer });
              imported += buffer.length;
              setImportProcessed(imported);
              // Estimation du total basée sur les lignes lues
              totalEstimated = Math.max(totalEstimated, imported);
              setImportTotal(totalEstimated);
              setImportProgress(Math.min(100, Math.round((imported / Math.max(imported + 100, totalEstimated)) * 100)));
              buffer.length = 0;
              parser.resume();
            } catch (error) {
              parser.abort();
              reject(error);
            }
          }
        },
        complete: async () => {
          try {
            // Envoyer les données restantes dans le buffer
            if (buffer.length > 0 && !importCancelledRef.current) {
              await api.post('/individuels/batch/import', { clients: buffer });
              imported += buffer.length;
              setImportProcessed(imported);
            }
            
            setImportTotal(imported);
            setImportProgress(100);
            
            const okMsg = selectedBanque
              ? `✓ ${imported} client(s) importé(s) avec succès dans la banque "${selectedBanque}"`
              : `✓ ${imported} client(s) importé(s) avec succès`;
            setImportResult({ type: 'success', message: okMsg });
            showToast(okMsg, 'success', 4000);

            // Recharger la liste
            await loadData();
            resolve();
          } catch (error) {
            reject(error);
          }
        },
        error: (error) => {
          reject(error);
        }
      });
    });
  };

  const handlePauseImport = () => {
    importPausedRef.current = true;
    setImportPaused(true);
    showToast('Import mis en pause', 'info', 2000);
  };

  const handleResumeImport = () => {
    importPausedRef.current = false;
    setImportPaused(false);
    showToast('Import repris', 'info', 2000);
  };

  const handleCancelImport = () => {
    if (window.confirm('Voulez-vous vraiment annuler l\'import en cours ?')) {
      importCancelledRef.current = true;
      importPausedRef.current = false;
      setImportPaused(false);
      showToast('Import en cours d\'annulation...', 'info', 2000);
    }
  };

  const cancelImport = () => {
    setShowImportModal(false);
    setImportFile(null);
    setImportPreview([]);
    setImportMode('add');
    setSelectedBanque('');
    setImportStep(1);
    setImportUploading(false);
    setImportProgress(0);
    setImportResult(null);
    setImportPaused(false);
    setImportProcessed(0);
    setImportTotal(0);
    importCancelledRef.current = false;
    importPausedRef.current = false;
    csvFileRef.current = null;
    isCSVImportRef.current = false;
  };

  const closeImportModal = () => {
    // Fermer après résultat
    cancelImport();
  };

  const downloadTemplate = () => {
    const headers = ['Banque', 'Nº de police', 'Client', 'Prime'];
    const examples = [
      ['SGCI', '12345', 'KOUAME Jean', '50000'],
      ['BICICI', '67890', 'YAO Marie', '75000'],
      ['SIB', '11223', 'N\'GORAN Paul', '60000']
    ];
    
    const ws = XLSX.utils.aoa_to_sheet([
      ['Template Import Clients Individuels'],
      [],
      ['Instructions:', 'Remplissez les colonnes ci-dessous. Nº de police (col. B) et Client (col. F) sont obligatoires. Banque est optionnelle et peut être renseignée plus tard. La Prime (col. R) est numérique.'],
      [],
      headers,
      ...examples
    ]);
    
    ws['!cols'] = [
      { wch: 20 },
      { wch: 18 },
      { wch: 30 },
      { wch: 15 }
    ];
    
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
      { s: { r: 2, c: 1 }, e: { r: 2, c: 3 } }
    ];
    
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, 'Template_Import_Clients.xlsx');
  };

  // Filtrer les clients
  const filteredIndividuels = individuels.filter(ind => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      ind.nom_client?.toLowerCase().includes(search) ||
      ind.numero_police?.toLowerCase().includes(search) ||
      ind.banque?.toLowerCase().includes(search)
    );
  });

  if (loading) return <div className="p-8">Chargement...</div>;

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
        <h2 className="text-2xl font-bold text-gray-900">Gestion des Clients Individuels</h2>
        <div className="flex gap-2">
          {userCanEdit && (
            <>
              <button
                onClick={() => setShowBanqueManager(true)}
                className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 flex items-center gap-2"
              >
                <span>🏦</span>
                <span>Gérer banques</span>
              </button>
              <label className="bg-orange-600 text-white px-4 py-2 rounded hover:bg-orange-700 flex items-center gap-2 cursor-pointer">
                <span>📥</span>
                <span>Importer Excel/CSV</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            </>
          )}
          <button
            onClick={handleExport}
            className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
          >
            <span>📊</span>
            <span>Exporter Excel</span>
          </button>
          {userCanEdit && (
            <button
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"
            >
              <span>+</span>
              <span>Nouveau client</span>
            </button>
          )}
        </div>
      </div>

      {/* Barre de recherche */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher par client, police ou banque..."
              className="w-full border rounded px-3 py-2 text-sm"
            />
          </div>
          {userCanEdit && (
            <button
              onClick={downloadTemplate}
              className="bg-gray-600 text-white px-3 py-2 rounded hover:bg-gray-700 flex items-center gap-2 whitespace-nowrap text-sm"
              title="Télécharger un fichier Excel template pour l'import"
            >
              <span>📋</span>
              <span>Template</span>
            </button>
          )}
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Effacer
            </button>
          )}
          <span className="text-sm text-gray-600">
            {filteredIndividuels.length} client(s)
          </span>
        </div>
      </div>

      {/* Formulaire modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">
              {editingId ? 'Modifier le client' : 'Nouveau client individuel'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Banque <span className="text-red-500">*</span>
                </label>
                <select
                  name="banque"
                  value={formData.banque}
                  onChange={handleChange}
                  className="w-full border rounded px-3 py-2"
                  required
                >
                  <option value="">-- Sélectionner une banque --</option>
                  {banques.map((b, i) => (
                    <option key={i} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Nº de police <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="numero_police"
                  value={formData.numero_police}
                  onChange={handleChange}
                  className="w-full border rounded px-3 py-2"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Nom du client <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="nom_client"
                  value={formData.nom_client}
                  onChange={handleChange}
                  className="w-full border rounded px-3 py-2"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Prime annuelle (FCFA)
                </label>
                <input
                  type="number"
                  name="prime_annuelle"
                  value={formData.prime_annuelle}
                  onChange={handleChange}
                  className="w-full border rounded px-3 py-2"
                  step="1"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 border rounded hover:bg-gray-100"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  {editingId ? 'Enregistrer les modifications' : 'Créer le client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal gestion des banques */}
      {showBanqueManager && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[80vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Gestion des banques</h2>
            
            {/* Ajouter une banque */}
            <div className="mb-4 p-4 bg-gray-50 rounded">
              <label className="block text-sm font-semibold mb-2">Ajouter une banque</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBanque}
                  onChange={(e) => setNewBanque(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddBanque())}
                  placeholder="Nom de la banque"
                  className="flex-1 border rounded px-3 py-2"
                />
                <button
                  type="button"
                  onClick={handleAddBanque}
                  className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                  Ajouter
                </button>
              </div>
            </div>

            {/* Liste des banques */}
            <div className="mb-4">
              <h3 className="text-sm font-semibold mb-2">Banques disponibles ({banques.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {banques.length === 0 ? (
                  <p className="text-gray-500 text-sm italic">Aucune banque enregistrée</p>
                ) : (
                  banques.map((banque, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <span>{banque}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteBanque(banque)}
                        className="text-red-600 hover:text-red-800 px-2"
                        title="Supprimer"
                      >
                        ✕
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowBanqueManager(false)}
                className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Liste des clients - continue in next part due to length... */}
      {/* (La suite du code reste identique à votre version actuelle avec la table, confirmations, etc.) */}
    </div>
  );
}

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

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    console.log('[IMPORT] Fichier sélectionné:', file.name, 'Type:', file.type, 'Taille:', file.size, 'bytes');
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        let jsonData = [];
        let isCSV = false;
        // Détection du format CSV par extension ou type MIME
        if (file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv') {
          isCSV = true;
          console.log('[IMPORT] Fichier CSV détecté. Taille:', file.size, 'bytes');
          
          // Pour les TRÈS gros fichiers, limiter à 50000 lignes max
          const text = event.target.result;
          const MAX_LINES = 50000;
          let lines = text.split('\n');
          
          if (lines.length > MAX_LINES) {
            console.warn(`[IMPORT] Fichier trop volumineux (${lines.length} lignes). Limitation à ${MAX_LINES} lignes.`);
            showToast(`Fichier très volumineux : seules les ${MAX_LINES} premières lignes seront importées.`, 'warning', 5000);
            lines = lines.slice(0, MAX_LINES);
          }
          
          console.log('[IMPORT] Nombre de lignes CSV à traiter:', lines.length);
          
          // Parser ligne par ligne de manière optimisée
          jsonData = [];
          const parseCSVLine = (line, separator) => {
            const cells = [];
            let current = '';
            let inQuotes = false;
            for (let i = 0; i < line.length; i++) {
              const char = line[i];
              if (char === '"') {
                inQuotes = !inQuotes;
              } else if (char === separator && !inQuotes) {
                cells.push(current.trim());
                current = '';
              } else {
                current += char;
              }
            }
            cells.push(current.trim());
            return cells;
          };
          
          // Détecter le séparateur sur la première ligne
          const firstLine = lines[0] || '';
          const separator = firstLine.includes(';') ? ';' : ',';
          console.log('[IMPORT] Séparateur détecté:', separator);
          
          // Parser toutes les lignes
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.trim() === '') continue;
            const cells = parseCSVLine(line, separator);
            if (cells.some(cell => cell !== '')) {
              jsonData.push(cells);
            }
          }
          
          console.log('[IMPORT] Premières 3 lignes CSV parsées:', jsonData.slice(0, 3));
        } else {
          // Essayer de parser comme Excel
          const data = new Uint8Array(event.target.result);
          console.log('[IMPORT] Données brutes lues:', data.length, 'bytes');
          const workbook = XLSX.read(data, { 
            type: 'array', 
            cellDates: true, 
            cellNF: false, 
            cellText: false, 
            raw: true,
            sheetRows: 0, // Lire TOUTES les lignes sans limite
            dense: false  // Mode normal (pas dense) pour compatibilité
          });
          console.log('[IMPORT] Workbook chargé, nombre de feuilles:', workbook.SheetNames.length);
          console.log('[IMPORT] Nom des feuilles:', workbook.SheetNames);
          const worksheet = workbook.Sheets[workbook.SheetNames[0]];
          console.log('[IMPORT] Feuille sélectionnée:', workbook.SheetNames[0]);
          console.log('[IMPORT] Plage de la feuille:', worksheet ? worksheet['!ref'] : undefined);
          
          // Debug : afficher les 5 premières clés de cellule trouvées
          if (worksheet) {
            const cellKeys = Object.keys(worksheet).filter(k => k !== '!ref' && k !== '!margins');
            console.log('[IMPORT] Nombre de cellules détectées:', cellKeys.length);
            console.log('[IMPORT] Premières clés de cellules:', cellKeys.slice(0, 10));
          }
          
          if (worksheet) {
            jsonData = XLSX.utils.sheet_to_json(worksheet, { 
              header: 1, 
              defval: null, 
              blankrows: false, 
              raw: true,
              range: 0 // Commencer à la ligne 0
            });
          }
        }
        if (jsonData && jsonData.length > 0) {
          console.log('[IMPORT] Première ligne (en-tête):', jsonData[0]);
        } else {
          console.log('[IMPORT] jsonData vide ou non défini');
        }
        for (let i = 1; jsonData && i < Math.min(jsonData.length, 4); i++) {
          const row = jsonData[i] || [];
          console.log(`[IMPORT] Ligne ${i}: B=[${row[1]}], F=[${row[5]}], R=[${row[17]}]`);
        }
        // Parsing complet
        console.log('[IMPORT] Début du parsing, total de lignes:', jsonData.length);
        console.log('[IMPORT] Premières 3 lignes brutes:', jsonData.slice(0, 3));
        console.log('[IMPORT] Nombre de colonnes ligne 0:', jsonData[0]?.length || 0);
        console.log('[IMPORT] Nombre de colonnes ligne 1:', jsonData[1]?.length || 0);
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
          if (!numero_police) {
            skippedRows++;
            continue;
          }
          if (!nom_client) {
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
        if (parsedData.length === 0) {
          showToast('Aucune donnée valide trouvée. Vérifiez que les colonnes B (N° Police) et F (Nom Client) contiennent des données.', 'error', 5000);
          return;
        }
        setImportPreview(parsedData);
        setImportFile(file);
        setImportStep(1); // Commencer par le choix de la banque
        setShowImportModal(true);
        setImportUploading(false);
        setImportProgress(0);
        setImportResult(null);
        if (skippedRows > 0) {
          showToast(`${parsedData.length} lignes détectées. ${skippedRows} ligne(s) ignorée(s) (entête/ligne sans N° Police).`, 'info', 4000);
        }
      } catch (error) {
        console.error('Erreur lecture Excel:', error);
        showToast('Erreur lors de la lecture du fichier Excel: ' + error.message, 'error', 5000);
      }
    };
    
    // Lire en texte pour CSV, en ArrayBuffer pour Excel
    if (file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv') {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  };

  const handleImport = async () => {
    if (importPreview.length === 0 || importUploading) return;

    try {
      setImportUploading(true);
      setImportProgress(0);
      setImportResult(null);
      
      let preservedCount = 0;
      let deletedCount = 0;
      
      if (importMode === 'replace') {
        const deleteResult = await api.delete('/individuels/all/confirm');
        preservedCount = deleteResult.data?.preserved || 0;
        deletedCount = deleteResult.data?.affectedRows || 0;
        
        if (preservedCount > 0) {
          showToast(`${deletedCount} client(s) supprimé(s), ${preservedCount} client(s) conservé(s) (avec paiements)`, 'info', 5000);
        }
      }

      const clientsToImport = selectedBanque
        ? importPreview.map(client => ({ ...client, banque: selectedBanque }))
        : [...importPreview];

      const total = clientsToImport.length;
      const batchSize = 50;
      let imported = 0;
      
      for (let i = 0; i < clientsToImport.length; i += batchSize) {
        const batch = clientsToImport.slice(i, i + batchSize);
        await api.post('/individuels/batch/import', { clients: batch });
        imported += batch.length;
        setImportProgress(Math.min(100, Math.round((imported / total) * 100)));
      }

      let okMsg = selectedBanque
        ? `✓ ${imported} client(s) importé(s) avec succès dans la banque "${selectedBanque}"`
        : `✓ ${imported} client(s) importé(s) avec succès`;
      
      if (importMode === 'replace' && preservedCount > 0) {
        okMsg += ` (${preservedCount} client(s) existant(s) avec paiements conservé(s))`;
      }
      
      setImportResult({ type: 'success', message: okMsg });
      showToast(okMsg, 'success', 5000);

      // Recharger la liste mais garder le modal ouvert pour montrer le statut
      await loadData();
    } catch (error) {
      console.error('Erreur import:', error);
      const msg = error?.response?.data?.error || error.message || 'Erreur';
      setImportResult({ type: 'error', message: 'Erreur import : ' + msg });
      showToast('Erreur import : ' + msg, 'error', 5000);
    } finally {
      setImportUploading(false);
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
                <span>Importer Excel</span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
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

      {/* Liste des clients */}
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Banque
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Nº de police
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Client
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Prime
                </th>
                {userCanEdit && (
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredIndividuels.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    {searchTerm ? 'Aucun client trouvé pour cette recherche' : 'Aucun client enregistré'}
                  </td>
                </tr>
              ) : (
                filteredIndividuels.map((ind) => (
                  <React.Fragment key={ind.id}>
                    <tr className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {ind.banque || '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {ind.numero_police || '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-700">
                        {ind.nom_client || '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-right text-gray-700">
                        {ind.prime_annuelle ? Math.round(ind.prime_annuelle).toLocaleString('fr-FR') : '—'}
                      </td>
                      {userCanEdit && (
                        <td className="px-6 py-4 text-sm text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleEdit(ind)}
                              className="text-blue-600 hover:text-blue-800"
                              title="Modifier"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => setConfirmDelete(ind.id)}
                              className="text-red-600 hover:text-red-800"
                              title="Supprimer"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                    
                    {/* Confirmation de suppression */}
                    {confirmDelete === ind.id && (
                      <tr className="bg-red-50">
                        <td colSpan={5} className="px-6 py-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-red-800">
                              ⚠️ Confirmer la suppression de ce client ?
                            </span>
                            <div className="flex gap-2">
                              <button
                                className="px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700 text-sm"
                                onClick={() => handleDelete(ind.id)}
                              >
                                Confirmer
                              </button>
                              <button
                                className="px-3 py-1 rounded border border-gray-300 hover:bg-gray-100 text-sm"
                                onClick={() => setConfirmDelete(null)}
                              >
                                Annuler
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal d'import Excel */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h3 className="text-lg font-semibold">
                {importStep === 1 ? 'Étape 1/2: Vérification du fichier' : `Étape 2/2: Aperçu - ${importPreview.length} client(s)`}
              </h3>
              <button onClick={cancelImport} className="text-gray-500 hover:text-gray-700 text-xl">✕</button>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
              {importStep === 1 ? (
                /* Étape 1: Vérification et choix éventuel de la banque */
                <div className="space-y-6">
                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <div>
                      {importFile && (
                        <>
                          <span className="font-semibold">Fichier sélectionné:</span> {importFile.name}
                          {typeof importFile.size === 'number' && (
                            <span> — {(importFile.size / 1024).toFixed(1)} Ko</span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="p-4 bg-yellow-50 border border-yellow-200 rounded">
                    <p className="text-sm font-semibold mb-2">ℹ️ Information importante:</p>
                    <p className="text-sm">
                      Votre fichier Excel a été analysé et <strong>{importPreview.length} clients</strong> ont été détectés.
                    </p>
                    <p className="text-sm mt-2">
                      La <strong>colonne Banque</strong> ne sera <u>pas importée</u>. Vous pourrez la renseigner manuellement plus tard pour chaque client. 
                      Vous pouvez éventuellement sélectionner ci-dessous une banque à attribuer à tous ces clients (facultatif).
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Sélectionner une banque (optionnel):
                    </label>
                    <select
                      value={selectedBanque}
                      onChange={(e) => setSelectedBanque(e.target.value)}
                      className="w-full border rounded px-3 py-2"
                    >
                      <option value="">-- Choisir une banque --</option>
                      {banques.map((b, idx) => (
                        <option key={idx} value={b}>{b}</option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">
                      Si une banque est choisie ici, elle sera affectée à toutes les lignes importées. Sinon, la banque restera vide et pourra être saisie plus tard.
                    </p>
                  </div>

                  <div className="p-4 bg-blue-50 border border-blue-200 rounded">
                    <p className="text-sm font-semibold mb-2">Structure du fichier détectée:</p>
                    <ul className="text-sm space-y-1">
                      <li>✅ <strong>Colonne B</strong>: N° de Police ({importPreview.length} détectés)</li>
                      <li>✅ <strong>Colonne F</strong>: Nom Client</li>
                      <li>✅ <strong>Colonne R</strong>: Prime annuelle</li>
                      <li>ℹ️ <strong>Banque</strong>: Non importée (vous pourrez la saisir plus tard)</li>
                    </ul>
                  </div>

                  <div className="mb-4">
                    <p className="text-sm font-semibold mb-2">Aperçu des 5 premières lignes:</p>
                    <div className="overflow-x-auto border rounded">
                      <table className="min-w-full text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left border-b">#</th>
                            <th className="px-3 py-2 text-left border-b">Nº Police (Col B)</th>
                            <th className="px-3 py-2 text-left border-b">Client (Col F)</th>
                            <th className="px-3 py-2 text-right border-b">Prime (Col R)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {importPreview.slice(0, 5).map((item, idx) => (
                            <tr key={idx} className="border-b hover:bg-gray-50">
                              <td className="px-3 py-2">{idx + 1}</td>
                              <td className="px-3 py-2">{item.numero_police}</td>
                              <td className="px-3 py-2">{item.nom_client}</td>
                              <td className="px-3 py-2 text-right">
                                {item.prime_annuelle ? Math.round(item.prime_annuelle).toLocaleString('fr-FR') : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {importPreview.length > 5 && (
                      <p className="text-xs text-gray-500 mt-2">... et {importPreview.length - 5} autre(s) ligne(s)</p>
                    )}
                  </div>
                </div>
              ) : (
                /* Étape 2: Aperçu et confirmation */
                <div className="space-y-4">
                  {importUploading && (
                    <div className="p-4 bg-blue-50 border border-blue-200 rounded">
                      <p className="text-sm font-semibold mb-2">Chargement en cours…</p>
                      <div className="w-full bg-blue-100 rounded h-2 overflow-hidden">
                        <div className="bg-blue-600 h-2" style={{ width: `${importProgress}%` }} />
                      </div>
                      <p className="text-xs text-gray-600 mt-2">Progression: {importProgress}%</p>
                    </div>
                  )}

                  {importResult && (
                    <div className={`p-4 rounded border ${importResult.type === 'success' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                      <p className="text-sm">{importResult.message}</p>
                    </div>
                  )}

                  <div className="p-4 bg-green-50 border border-green-200 rounded">
                    <p className="text-sm">
                      <strong>Banque sélectionnée:</strong> {selectedBanque || '— (aucune, laissera vide)'}
                    </p>
                    <p className="text-sm mt-1">
                      {selectedBanque
                        ? `Tous les ${importPreview.length} clients seront importés avec cette banque.`
                        : `Les ${importPreview.length} clients seront importés sans banque (modifiable ensuite).`}
                    </p>
                  </div>

                  <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded">
                    <p className="text-sm font-semibold mb-2">Mode d'import:</p>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          value="add"
                          checked={importMode === 'add'}
                          onChange={(e) => setImportMode(e.target.value)}
                          className="w-4 h-4"
                        />
                        <span className="text-sm">
                          <strong>Ajouter</strong> - Conserver les clients existants et ajouter les nouveaux
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          value="replace"
                          checked={importMode === 'replace'}
                          onChange={(e) => setImportMode(e.target.value)}
                          className="w-4 h-4"
                        />
                        <span className="text-sm">
                          <strong>Remplacer</strong> - Supprimer tous les clients existants
                        </span>
                      </label>
                    </div>
                    {importMode === 'replace' && (
                      <p className="text-xs text-red-600 mt-2">⚠️ Attention: Cette action supprimera tous les {individuels.length} clients existants!</p>
                    )}
                  </div>

                  <div>
                    <p className="text-sm font-semibold mb-2">Aperçu final (10 premières lignes):</p>
                    <div className="overflow-x-auto border rounded">
                      <table className="min-w-full text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left border-b">#</th>
                            <th className="px-3 py-2 text-left border-b">Banque</th>
                            <th className="px-3 py-2 text-left border-b">Nº Police</th>
                            <th className="px-3 py-2 text-left border-b">Client</th>
                            <th className="px-3 py-2 text-right border-b">Prime</th>
                          </tr>
                        </thead>
                        <tbody>
                          {importPreview.slice(0, 10).map((item, idx) => (
                            <tr key={idx} className="border-b hover:bg-gray-50">
                              <td className="px-3 py-2">{idx + 1}</td>
                              <td className="px-3 py-2 font-semibold text-green-700">{selectedBanque || '—'}</td>
                              <td className="px-3 py-2">{item.numero_police}</td>
                              <td className="px-3 py-2">{item.nom_client}</td>
                              <td className="px-3 py-2 text-right">
                                {item.prime_annuelle ? Math.round(item.prime_annuelle).toLocaleString('fr-FR') : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {importPreview.length > 10 && (
                      <p className="text-xs text-gray-500 mt-2">... et {importPreview.length - 10} autre(s) ligne(s)</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50">
              <button
                onClick={cancelImport}
                className="px-4 py-2 border rounded hover:bg-gray-100"
                disabled={importUploading}
              >
                Annuler
              </button>
              <div className="flex gap-3">
                {importStep === 2 && (
                  <button
                    onClick={() => setImportStep(1)}
                    className="px-4 py-2 border rounded hover:bg-gray-100"
                    disabled={importUploading}
                  >
                    ← Retour
                  </button>
                )}
                {importStep === 1 ? (
                  <button
                    onClick={() => setImportStep(2)}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                  >
                    Suivant →
                  </button>
                ) : importResult ? (
                  <button
                    onClick={closeImportModal}
                    className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                  >
                    Fermer
                  </button>
                ) : (
                  <button
                    onClick={handleImport}
                    disabled={importUploading}
                    className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                  >
                    {importUploading ? `Import… ${importProgress}%` : `✓ Importer ${importPreview.length} client(s)`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
